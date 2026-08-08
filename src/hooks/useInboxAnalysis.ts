import { useCallback, useEffect, useRef, useState } from "react";
import type { InboxAnalysis } from "@/types/inbox";

/** How often the page checks in, for both poll-only and auto-run mode. */
export const REFRESH_INTERVAL_MS = 5 * 60 * 1000;

/** How often we ask the dev server whether a skill run has finished. */
const STATUS_POLL_MS = 3000;

const AUTO_REFRESH_STORAGE_KEY = "acme-dashboard:inbox-auto-refresh";

export type RunState = "idle" | "running" | "error";

interface RunStatus {
  state: RunState;
  startedAt: string | null;
  finishedAt: string | null;
  error: string | null;
}

export interface UseInboxAnalysisResult {
  data: InboxAnalysis | null;
  loading: boolean;
  error: string | null;
  /** No analysis has ever been generated — a first-run state, not a failure. */
  empty: boolean;
  /** A skill run is in flight. */
  running: boolean;
  /** False in a built bundle, where there is no dev server to run the skill. */
  available: boolean;
  lastFetched: Date | null;
  refresh: () => void;
  autoRefresh: boolean;
  setAutoRefresh: (on: boolean) => void;
}

interface JsonResponse<T> {
  ok: boolean;
  status: number;
  body: T | null;
  /** False when the reply wasn't JSON at all — i.e. there is no endpoint here. */
  isJson: boolean;
}

/**
 * Fetches JSON, treating a non-JSON body as "no endpoint here". A production
 * build has no middleware, and its SPA fallback answers `/api/...` with
 * index.html and a 200 — which would otherwise parse as a mystery failure.
 */
async function fetchJson<T>(url: string, init?: RequestInit): Promise<JsonResponse<T>> {
  const response = await fetch(url, { cache: "no-store", ...init });
  const contentType = response.headers.get("content-type") ?? "";

  if (!contentType.includes("application/json")) {
    return { ok: false, status: response.status, body: null, isJson: false };
  }

  return {
    ok: response.ok,
    status: response.status,
    body: (await response.json()) as T,
    isJson: true,
  };
}

function readStoredAutoRefresh(): boolean {
  try {
    return window.localStorage.getItem(AUTO_REFRESH_STORAGE_KEY) === "true";
  } catch {
    // Private browsing or a blocked storage partition — default to off.
    return false;
  }
}

/**
 * Loads `inbox-analysis.json` from the dev-server middleware, and can ask it to
 * re-run the `inbox-action-dashboard` skill.
 *
 * Every 5 minutes it either re-reads the analysis file (auto-refresh off, the
 * default — no Gmail traffic) or triggers a full skill run (auto-refresh on).
 */
export function useInboxAnalysis(): UseInboxAnalysisResult {
  const [data, setData] = useState<InboxAnalysis | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [empty, setEmpty] = useState(false);
  const [running, setRunning] = useState(false);
  const [available, setAvailable] = useState(true);
  const [lastFetched, setLastFetched] = useState<Date | null>(null);
  const [autoRefresh, setAutoRefreshState] = useState(readStoredAutoRefresh);

  const cancelled = useRef(false);

  useEffect(() => {
    cancelled.current = false;
    return () => {
      cancelled.current = true;
    };
  }, []);

  const loadAnalysis = useCallback(async () => {
    try {
      const { ok, status, body, isJson } = await fetchJson<InboxAnalysis>("/api/inbox/analysis");
      if (cancelled.current) return;

      // No JSON at all means no middleware (a built bundle). That is a missing
      // capability, not a failed run — the header already explains it, so don't
      // raise a red error banner on top.
      if (!isJson) {
        setAvailable(false);
        setEmpty(true);
        setData(null);
        setError(null);
        return;
      }

      if (status === 404) {
        // Either no analysis yet, or no middleware at all (static build).
        setEmpty(true);
        setData(null);
        setError(null);
        return;
      }

      if (!ok || !body) {
        setError("Could not read inbox-analysis.json from the dev server.");
        return;
      }

      setData(body);
      setEmpty(false);
      setError(null);
      setLastFetched(new Date());
    } catch (err: unknown) {
      if (cancelled.current) return;
      setError(err instanceof Error ? err.message : "Failed to load the inbox analysis");
    } finally {
      if (!cancelled.current) setLoading(false);
    }
  }, []);

  /** Polls the run status until the skill run leaves `running`. */
  const waitForRun = useCallback(async () => {
    while (!cancelled.current) {
      await new Promise((resolve) => setTimeout(resolve, STATUS_POLL_MS));
      if (cancelled.current) return;

      const { ok, body } = await fetchJson<RunStatus>("/api/inbox/status");
      if (cancelled.current) return;

      if (!ok || !body) {
        setError("Lost contact with the dev server while the skill was running.");
        setRunning(false);
        return;
      }

      if (body.state !== "running") {
        setRunning(false);
        if (body.state === "error") {
          setError(body.error ?? "The skill run failed.");
        } else {
          setError(null);
        }
        await loadAnalysis();
        return;
      }
    }
  }, [loadAnalysis]);

  const refresh = useCallback(async () => {
    if (cancelled.current) return;

    setRunning(true);
    setError(null);

    try {
      const { ok, status, body } = await fetchJson<RunStatus>("/api/inbox/refresh", {
        method: "POST",
      });
      if (cancelled.current) return;

      // 409 means a run was already in flight — join it rather than failing.
      if (!ok && status !== 409) {
        if (status === 404) setAvailable(false);
        setRunning(false);
        setError(
          status === 404
            ? "The refresh endpoint is not available — run the app with `npm run dev`."
            : (body?.error ?? "Could not start the skill run."),
        );
        return;
      }

      await waitForRun();
    } catch (err: unknown) {
      if (cancelled.current) return;
      setRunning(false);
      setError(err instanceof Error ? err.message : "Could not start the skill run");
    }
  }, [waitForRun]);

  // Keep the interval callbacks fresh without tearing down the timer each time.
  const refreshRef = useRef(refresh);
  const loadRef = useRef(loadAnalysis);
  useEffect(() => {
    refreshRef.current = refresh;
    loadRef.current = loadAnalysis;
  }, [refresh, loadAnalysis]);

  // Probe for the middleware, then load whatever analysis already exists.
  useEffect(() => {
    let stale = false;

    void (async () => {
      const { ok, body } = await fetchJson<RunStatus>("/api/inbox/status");
      if (stale || cancelled.current) return;

      setAvailable(ok && body !== null);
      if (ok && body?.state === "running") {
        setRunning(true);
        void waitForRun();
      }

      await loadAnalysis();
    })();

    return () => {
      stale = true;
    };
  }, [loadAnalysis, waitForRun]);

  // The 5-minute tick. Off  -> re-read the file. On -> run the skill again.
  useEffect(() => {
    const timer = setInterval(() => {
      if (autoRefresh) {
        void refreshRef.current();
      } else {
        void loadRef.current();
      }
    }, REFRESH_INTERVAL_MS);

    return () => clearInterval(timer);
  }, [autoRefresh]);

  const setAutoRefresh = useCallback((on: boolean) => {
    setAutoRefreshState(on);
    try {
      window.localStorage.setItem(AUTO_REFRESH_STORAGE_KEY, String(on));
    } catch {
      // Storage unavailable — the toggle still works for this session.
    }
  }, []);

  return {
    data,
    loading,
    error,
    empty,
    running,
    available,
    lastFetched,
    refresh: () => void refresh(),
    autoRefresh,
    setAutoRefresh,
  };
}
