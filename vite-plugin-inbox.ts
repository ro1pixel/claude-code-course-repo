import { spawn, type ChildProcess } from "node:child_process";
import { mkdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import type { IncomingMessage, ServerResponse } from "node:http";
import type { Plugin } from "vite";

/**
 * Dev-server bridge between the Inbox tab and the `inbox-action-dashboard`
 * skill.
 *
 * Acme Dashboard is a static SPA, so the browser cannot run a Claude Code skill
 * or reach the Gmail connector. This plugin gives the page a server-side
 * counterpart during `npm run dev`: it spawns the headless `claude` CLI, which
 * writes `.inbox/inbox-analysis.json`, and serves that file back.
 *
 * There is no production equivalent — a built bundle has no server to spawn a
 * process, and the page degrades to read-only when these routes are absent.
 */

const OUTPUT_DIR = ".inbox";
const ANALYSIS_FILE = "inbox-analysis.json";

/** The skill caps a run at 50 messages; `list_drafts` rejects a larger page. */
const MAX_LIMIT = 50;
const DEFAULT_LIMIT = 50;

/** A 50-message triage is slow. Generous, but not unbounded. */
const RUN_TIMEOUT_MS = 15 * 60 * 1000;

/** How much CLI output to keep for an error message. */
const ERROR_EXCERPT_CHARS = 600;

type RunState = "idle" | "running" | "error";

interface RunStatus {
  state: RunState;
  startedAt: string | null;
  finishedAt: string | null;
  error: string | null;
}

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  const payload = JSON.stringify(body);
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json");
  res.setHeader("Cache-Control", "no-store");
  res.end(payload);
}

/**
 * Pulls the assistant's closing message out of `--output-format json`, so a run
 * that exits cleanly without producing a file can still explain itself (the
 * skill stops rather than inventing mail when a prerequisite is missing).
 */
function explainFailure(stdout: string, stderr: string): string {
  try {
    const parsed = JSON.parse(stdout) as { result?: string };
    if (typeof parsed.result === "string" && parsed.result.trim()) {
      return parsed.result.trim().slice(0, ERROR_EXCERPT_CHARS);
    }
  } catch {
    // Not JSON — fall through to the raw streams below.
  }

  const raw = (stderr.trim() || stdout.trim()).slice(-ERROR_EXCERPT_CHARS);
  return raw || "The skill run produced no output.";
}

export function inboxDashboardPlugin(): Plugin {
  let status: RunStatus = { state: "idle", startedAt: null, finishedAt: null, error: null };
  let child: ChildProcess | null = null;

  return {
    name: "acme-inbox-dashboard",
    // Dev only: `vite build` output has no server to run the skill.
    apply: "serve",

    configureServer(server) {
      const root = server.config.root;
      const outputDir = path.resolve(root, OUTPUT_DIR);
      const analysisPath = path.join(outputDir, ANALYSIS_FILE);

      function startRun(limit: number): void {
        const startedAt = new Date();
        status = {
          state: "running",
          startedAt: startedAt.toISOString(),
          finishedAt: null,
          error: null,
        };

        // `--allowedTools` is deliberately minimal. The skill reads the seeded
        // [DEMO] draft corpus with list_drafts and nothing else — it never
        // calls get_thread, and none of Gmail's write tools are permitted.
        const args = [
          "-p",
          `/inbox-action-dashboard ${limit}`,
          "--output-format",
          "json",
          "--append-system-prompt",
          `Write ${ANALYSIS_FILE} and inbox-dashboard.html into ${outputDir}/ and create nothing elsewhere. That directory is already covered by the '${OUTPUT_DIR}/' rule in .gitignore, so no gitignore change is needed and you must not edit .gitignore.`,
          "--allowedTools",
          "mcp__claude_ai_Gmail__list_drafts",
          "Read",
          "Write",
          "Bash",
        ];

        // spawn, never exec: no shell, so nothing here can be interpolated.
        const proc = spawn("claude", args, { cwd: root, env: process.env });
        child = proc;

        let stdout = "";
        let stderr = "";
        proc.stdout?.on("data", (chunk: Buffer) => (stdout += chunk.toString()));
        proc.stderr?.on("data", (chunk: Buffer) => (stderr += chunk.toString()));

        const timer = setTimeout(() => {
          proc.kill("SIGTERM");
          stderr += `\nTimed out after ${RUN_TIMEOUT_MS / 60000} minutes.`;
        }, RUN_TIMEOUT_MS);

        proc.on("error", (err) => {
          clearTimeout(timer);
          child = null;
          status = {
            state: "error",
            startedAt: status.startedAt,
            finishedAt: new Date().toISOString(),
            error: `Could not run the \`claude\` CLI — is it on your PATH? (${err.message})`,
          };
        });

        proc.on("close", (code) => {
          clearTimeout(timer);
          child = null;
          const finishedAt = new Date().toISOString();

          void (async () => {
            // Exit 0 is not proof of success: the skill stops without writing
            // when a prerequisite is missing. Require a file written *by this
            // run*, so a stale analysis from an earlier run is never mistaken
            // for a fresh one.
            let fresh = false;
            try {
              const stats = await stat(analysisPath);
              fresh = stats.mtimeMs >= startedAt.getTime();
            } catch {
              fresh = false;
            }

            if (code === 0 && fresh) {
              status = { state: "idle", startedAt: status.startedAt, finishedAt, error: null };
              return;
            }

            status = {
              state: "error",
              startedAt: status.startedAt,
              finishedAt,
              error:
                code === 0
                  ? `The skill ran but wrote no ${ANALYSIS_FILE}. It said: ${explainFailure(stdout, stderr)}`
                  : `The skill run exited with code ${code}. ${explainFailure(stdout, stderr)}`,
            };
          })();
        });
      }

      server.middlewares.use(
        (req: IncomingMessage, res: ServerResponse, next: (err?: unknown) => void) => {
          const pathname = req.url?.split("?")[0];
          if (!pathname?.startsWith("/api/inbox/")) {
            next();
            return;
          }

          if (pathname === "/api/inbox/status" && req.method === "GET") {
            sendJson(res, 200, status);
            return;
          }

          if (pathname === "/api/inbox/analysis" && req.method === "GET") {
            void (async () => {
              try {
                const contents = await readFile(analysisPath, "utf8");
                res.statusCode = 200;
                res.setHeader("Content-Type", "application/json");
                res.setHeader("Cache-Control", "no-store");
                res.end(contents);
              } catch {
                sendJson(res, 404, { reason: "no-analysis" });
              }
            })();
            return;
          }

          if (pathname === "/api/inbox/refresh" && req.method === "POST") {
            if (status.state === "running") {
              sendJson(res, 409, { ...status, error: "A skill run is already in flight." });
              return;
            }

            // `Number(null)` is 0, so an absent ?limit must be checked for
            // explicitly — otherwise it clamps to 1 and triages a single message.
            const requestedRaw = new URL(req.url ?? "", "http://localhost").searchParams.get(
              "limit",
            );
            const requested = requestedRaw === null ? Number.NaN : Number(requestedRaw);
            const limit = Number.isFinite(requested)
              ? Math.min(Math.max(Math.trunc(requested), 1), MAX_LIMIT)
              : DEFAULT_LIMIT;

            void (async () => {
              await mkdir(outputDir, { recursive: true });
              startRun(limit);
              sendJson(res, 202, status);
            })();
            return;
          }

          sendJson(res, 404, { reason: "unknown-route" });
        },
      );

      // Don't leave a triage run orphaned when the dev server stops.
      const stopChild = () => child?.kill("SIGTERM");
      server.httpServer?.on("close", stopChild);
      process.once("exit", stopChild);
    },
  };
}
