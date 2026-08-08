import { AlertTriangle, CheckCircle2, Clock, Inbox, ListChecks, RefreshCw } from "lucide-react";
import { StatCard } from "@/components/StatCard";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useInboxAnalysis } from "@/hooks/useInboxAnalysis";
import {
  countActions,
  countDeadlines,
  deriveCounts,
  earliestDeadline,
  findCountDrift,
  flattenActions,
  formatRelativeTime,
  formatTimestamp,
  senderLabel,
  tallyCategories,
} from "@/lib/inbox-analysis";
import { cn } from "@/lib/utils";
import type { InboxMessage, InboxPriority } from "@/types/inbox";

const PRIORITY_VARIANT: Record<InboxPriority, "destructive" | "default" | "secondary" | "outline"> =
  {
    urgent: "destructive",
    high: "default",
    normal: "secondary",
    low: "outline",
  };

function PriorityBadge({ priority }: { priority: InboxPriority }) {
  return <Badge variant={PRIORITY_VARIANT[priority] ?? "secondary"}>{priority}</Badge>;
}

function ReviewBadge({ message }: { message: InboxMessage }) {
  if (!message.needsReview) {
    return (
      <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
        <CheckCircle2 className="size-3" /> ok
      </span>
    );
  }

  return (
    <Badge variant="outline" title={message.reviewReason ?? undefined}>
      <AlertTriangle className="size-3" /> review
    </Badge>
  );
}

export function InboxPage() {
  const {
    data,
    loading,
    error,
    empty,
    running,
    available,
    lastFetched,
    refresh,
    autoRefresh,
    setAutoRefresh,
  } = useInboxAnalysis();

  const messages = data?.messages ?? [];
  const counts = deriveCounts(messages);
  const drift = findCountDrift(data?.counts, counts);
  const categories = tallyCategories(messages, data?.categories);
  const actions = flattenActions(messages);
  const largestCategory = categories.reduce((n, c) => Math.max(n, c.count), 0) || 1;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Inbox</h1>
          <p className="text-muted-foreground">
            Triaged by the <code className="text-xs">inbox-action-dashboard</code> skill — the
            seeded <code className="text-xs">[DEMO]</code> corpus, never your real mail.
          </p>
          {data ? (
            <p className="mt-1 text-xs text-muted-foreground">
              Generated {formatTimestamp(data.generatedAt)} · source{" "}
              <code className="text-xs">{data.source}</code> · query{" "}
              <code className="text-xs">{data.request?.query}</code>
              {data.request?.window ? ` · window ${data.request.window}` : ""} · read{" "}
              {formatRelativeTime(lastFetched, new Date())}
            </p>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2">
            <Switch
              id="inbox-auto-refresh"
              checked={autoRefresh}
              onCheckedChange={setAutoRefresh}
              disabled={!available}
            />
            <Label htmlFor="inbox-auto-refresh" className="text-sm font-normal">
              Auto-refresh (5 min)
            </Label>
          </div>

          <Button onClick={refresh} disabled={running || !available}>
            <RefreshCw className={cn("size-4", running && "animate-spin")} />
            {running ? "Running skill…" : "Refresh now"}
          </Button>
        </div>
      </div>

      {!available ? (
        <p className="text-sm text-muted-foreground">
          Refreshing runs the skill from the Vite dev server, so it is only available under{" "}
          <code className="text-xs">npm run dev</code>. This build can only display an analysis that
          already exists.
        </p>
      ) : null}

      {error ? (
        <Card className="border-destructive">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-destructive">The skill run did not finish</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm whitespace-pre-wrap text-muted-foreground">{error}</p>
          </CardContent>
        </Card>
      ) : null}

      {drift.length > 0 ? (
        <p className="text-sm text-destructive">
          <strong>Count mismatch.</strong> The page recomputed{" "}
          {drift
            .map((d) => `${d.key} = ${d.derived} (the analysis file says ${d.stated})`)
            .join(", ")}
          . The recomputed values are shown below.
        </p>
      ) : null}

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-28 w-full" />
          ))}
        </div>
      ) : empty ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
            <Inbox className="size-8 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">
              {available ? (
                <>
                  No inbox analysis yet. Click <strong>Refresh now</strong> to run the skill over
                  the seeded demo corpus.
                </>
              ) : (
                <>
                  No inbox analysis to show. Start the app with{" "}
                  <code className="text-xs">npm run dev</code> to generate one.
                </>
              )}
            </p>
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              title="Analyzed"
              value={counts.analyzed}
              icon={Inbox}
              hint="messages triaged"
            />
            <StatCard
              title="Actionable"
              value={counts.actionable}
              icon={ListChecks}
              hint={`${countActions(messages)} extracted action${countActions(messages) === 1 ? "" : "s"}`}
            />
            <StatCard
              title="Urgent"
              value={counts.urgent}
              icon={Clock}
              hint={`${countDeadlines(messages)} with a stated deadline`}
            />
            <StatCard
              title="Needs review"
              value={counts.needsReview}
              icon={AlertTriangle}
              hint="classified with low confidence"
            />
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Categories</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {categories.length === 0 ? (
                <p className="text-sm text-muted-foreground">No categories found.</p>
              ) : (
                categories.map((category) => (
                  <div key={category.name} className="flex items-center gap-3">
                    <span className="w-24 shrink-0 text-sm capitalize">{category.name}</span>
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full bg-primary"
                        style={{ width: `${(category.count / largestCategory) * 100}%` }}
                      />
                    </div>
                    <span className="w-8 shrink-0 text-right text-sm tabular-nums">
                      {category.count}
                    </span>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>What needs doing</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {actions.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No actions were extracted from these messages.
                </p>
              ) : (
                actions.map(({ message, action }, i) => (
                  <div
                    key={`${message.id}-${i}`}
                    className="flex flex-wrap items-center gap-2 border-b pb-3 last:border-b-0 last:pb-0"
                  >
                    <span className="w-full font-medium sm:w-auto sm:flex-1">{action.what}</span>
                    <PriorityBadge priority={message.priority} />
                    <span className="text-xs text-muted-foreground">{senderLabel(message)}</span>
                    <span className="text-xs text-muted-foreground">
                      “{message.subject || "(no subject)"}”
                    </span>
                    <span className="text-xs tabular-nums text-muted-foreground">
                      due {action.deadline ?? "—"}
                    </span>
                    {message.needsReview ? <ReviewBadge message={message} /> : null}
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>All messages</CardTitle>
            </CardHeader>
            <CardContent>
              {/* Table brings its own overflow-x-auto container. */}
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>From</TableHead>
                    <TableHead>Subject</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead>Priority</TableHead>
                    <TableHead>Due</TableHead>
                    <TableHead>Review</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {messages.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} className="text-muted-foreground">
                        No messages found.
                      </TableCell>
                    </TableRow>
                  ) : (
                    messages.map((message) => (
                      <TableRow key={message.id}>
                        <TableCell className="whitespace-nowrap">
                          {formatTimestamp(message.date)}
                        </TableCell>
                        <TableCell>{senderLabel(message)}</TableCell>
                        {/* Let the summary wrap, so one long line cannot push
                              priority and due date off the right edge. */}
                        <TableCell className="max-w-md min-w-64 whitespace-normal">
                          <div className="font-medium">{message.subject || "(no subject)"}</div>
                          {message.summary ? (
                            <div className="text-xs text-muted-foreground">{message.summary}</div>
                          ) : null}
                        </TableCell>
                        <TableCell className="capitalize">{message.category}</TableCell>
                        <TableCell>
                          <PriorityBadge priority={message.priority} />
                        </TableCell>
                        <TableCell className="whitespace-nowrap tabular-nums">
                          {earliestDeadline(message) ?? "—"}
                        </TableCell>
                        <TableCell>
                          <ReviewBadge message={message} />
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          <p className="text-xs text-muted-foreground">
            Summaries only — no message bodies or attachments are read into this page.
          </p>
        </>
      )}
    </div>
  );
}
