import type {
  InboxAction,
  InboxCategoryTally,
  InboxCounts,
  InboxMessage,
  InboxPriority,
} from "@/types/inbox";

/**
 * Pure derivations over an inbox analysis. Ported from the recompute block in
 * `.claude/skills/inbox-action-dashboard/assets/dashboard-template.html` so the
 * React page and the skill's own standalone HTML agree number for number.
 *
 * These functions are deliberately defensive: `inbox-analysis.json` is written
 * by a model, so a field can be absent or off-schema even though the types say
 * otherwise.
 */

/** Sort weight for each priority. Lower sorts first. */
export const PRIORITY_ORDER: Record<InboxPriority, number> = {
  urgent: 0,
  high: 1,
  normal: 2,
  low: 3,
};

/** Priorities in display order — used for legends and grouping. */
export const PRIORITIES: InboxPriority[] = ["urgent", "high", "normal", "low"];

const UNKNOWN_PRIORITY_WEIGHT = 9;

function priorityWeight(priority: InboxPriority | undefined): number {
  return priority !== undefined && priority in PRIORITY_ORDER
    ? PRIORITY_ORDER[priority]
    : UNKNOWN_PRIORITY_WEIGHT;
}

function actionsOf(message: InboxMessage): InboxAction[] {
  return Array.isArray(message.actions) ? message.actions : [];
}

/**
 * Recomputes the four headline numbers from `messages`. The skill records its
 * own `counts`; these are the ones the page actually displays.
 */
export function deriveCounts(messages: InboxMessage[]): InboxCounts {
  return {
    analyzed: messages.length,
    actionable: messages.filter((m) => actionsOf(m).length > 0).length,
    urgent: messages.filter((m) => m.priority === "urgent").length,
    needsReview: messages.filter((m) => m.needsReview === true).length,
  };
}

export interface CountDrift {
  key: keyof InboxCounts;
  stated: number;
  derived: number;
}

/**
 * Compares the counts recorded in the analysis file against the recomputed
 * ones. A mismatch means the skill's arithmetic drifted from its own data — the
 * page surfaces it rather than hiding it, exactly as the skill's template does.
 */
export function findCountDrift(
  stated: Partial<InboxCounts> | undefined,
  derived: InboxCounts,
): CountDrift[] {
  if (!stated) return [];

  return (Object.keys(derived) as (keyof InboxCounts)[])
    .filter((key) => typeof stated[key] === "number" && stated[key] !== derived[key])
    .map((key) => ({ key, stated: stated[key] as number, derived: derived[key] }));
}

export interface FlatAction {
  message: InboxMessage;
  action: InboxAction;
}

/**
 * One row per obligation across every message, most pressing first: priority,
 * then earliest stated deadline, with undated actions after dated ones.
 */
export function flattenActions(messages: InboxMessage[]): FlatAction[] {
  const flat: FlatAction[] = [];
  for (const message of messages) {
    for (const action of actionsOf(message)) {
      flat.push({ message, action });
    }
  }

  return flat.sort((a, b) => {
    const byPriority = priorityWeight(a.message.priority) - priorityWeight(b.message.priority);
    if (byPriority !== 0) return byPriority;

    if (a.action.deadline && b.action.deadline) {
      return a.action.deadline < b.action.deadline ? -1 : 1;
    }
    if (a.action.deadline) return -1;
    if (b.action.deadline) return 1;
    return 0;
  });
}

/**
 * Category totals, largest first. Falls back to counting from `messages` when
 * the analysis file omits `categories`.
 */
export function tallyCategories(
  messages: InboxMessage[],
  recorded?: InboxCategoryTally[],
): InboxCategoryTally[] {
  const tallies =
    Array.isArray(recorded) && recorded.length > 0
      ? [...recorded]
      : Object.entries(
          messages.reduce<Record<string, number>>((acc, m) => {
            const key = m.category || "uncategorized";
            acc[key] = (acc[key] ?? 0) + 1;
            return acc;
          }, {}),
        ).map(([name, count]) => ({ name, count }));

  return tallies.sort((a, b) => b.count - a.count);
}

/** Total number of extracted actions across all messages. */
export function countActions(messages: InboxMessage[]): number {
  return messages.reduce((n, m) => n + actionsOf(m).length, 0);
}

/** How many extracted actions carry a stated deadline. */
export function countDeadlines(messages: InboxMessage[]): number {
  return messages.reduce((n, m) => n + actionsOf(m).filter((a) => a.deadline).length, 0);
}

/** The earliest stated deadline across a message's actions, or null. */
export function earliestDeadline(message: InboxMessage): string | null {
  const deadlines = actionsOf(message)
    .map((a) => a.deadline)
    .filter((d): d is string => Boolean(d))
    .sort();

  return deadlines[0] ?? null;
}

/** Display name for a sender, preferring the human name over the address. */
export function senderLabel(message: InboxMessage): string {
  return message.from?.name || message.from?.address || "unknown sender";
}

/**
 * Formats an ISO timestamp for display. Returns an em dash for a missing value
 * and the raw string for anything unparseable — never throws, never invents.
 */
export function formatTimestamp(iso: string | null | undefined): string {
  if (!iso) return "—";

  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;

  return `${date.toLocaleDateString(undefined, { month: "short", day: "numeric" })} ${date.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}`;
}

/** Human "3 min ago" style label for the header freshness indicator. */
export function formatRelativeTime(from: Date | null, now: Date): string {
  if (!from || Number.isNaN(from.getTime())) return "never";

  const seconds = Math.round((now.getTime() - from.getTime()) / 1000);
  if (seconds < 60) return "just now";

  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;

  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} hr ago`;

  return `${Math.round(hours / 24)} d ago`;
}
