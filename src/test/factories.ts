import type { InboxAnalysis, InboxMessage } from "@/types/inbox";

const BASE_INBOX_MESSAGE: InboxMessage = {
  id: "msg-1",
  date: "2026-08-05T14:22:00Z",
  from: { name: "Base Sender", address: "sender@example.com" },
  subject: "Base subject",
  summary: "A one-line summary of the message.",
  category: "fyi",
  priority: "normal",
  actions: [],
  needsReview: false,
  reviewReason: null,
};

export function makeInboxMessage(overrides: Partial<InboxMessage> = {}): InboxMessage {
  return { ...BASE_INBOX_MESSAGE, ...overrides };
}

/**
 * Builds an analysis whose `counts` are consistent with its `messages` unless a
 * test deliberately overrides them to exercise the drift banner.
 */
export function makeInboxAnalysis(overrides: Partial<InboxAnalysis> = {}): InboxAnalysis {
  const messages = overrides.messages ?? [makeInboxMessage()];

  return {
    generatedAt: "2026-08-08T09:14:00Z",
    source: "gmail-demo",
    request: { raw: "50", query: "[DEMO] From:", limit: 50 },
    counts: {
      analyzed: messages.length,
      actionable: messages.filter((m) => m.actions.length > 0).length,
      urgent: messages.filter((m) => m.priority === "urgent").length,
      needsReview: messages.filter((m) => m.needsReview).length,
    },
    categories: [],
    ...overrides,
    messages,
  };
}
