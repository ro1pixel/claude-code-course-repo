import { describe, it, expect } from "vitest";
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
import { makeInboxMessage } from "@/test/factories";

describe("deriveCounts", () => {
  it("counts an empty analysis as all zeroes", () => {
    expect(deriveCounts([])).toEqual({
      analyzed: 0,
      actionable: 0,
      urgent: 0,
      needsReview: 0,
    });
  });

  it("counts messages with at least one action as actionable, not actions", () => {
    const messages = [
      makeInboxMessage({
        id: "two-actions",
        actions: [
          { what: "Send the slides", deadline: null },
          { what: "Book the travel", deadline: null },
        ],
      }),
      makeInboxMessage({ id: "no-actions", actions: [] }),
    ];

    expect(deriveCounts(messages).actionable).toBe(1);
    expect(countActions(messages)).toBe(2);
  });

  it("counts urgent and needsReview independently", () => {
    const messages = [
      makeInboxMessage({ id: "a", priority: "urgent", needsReview: false }),
      makeInboxMessage({ id: "b", priority: "low", needsReview: true }),
      makeInboxMessage({ id: "c", priority: "urgent", needsReview: true }),
    ];

    const counts = deriveCounts(messages);
    expect(counts.analyzed).toBe(3);
    expect(counts.urgent).toBe(2);
    expect(counts.needsReview).toBe(2);
  });
});

describe("findCountDrift", () => {
  const derived = { analyzed: 3, actionable: 1, urgent: 2, needsReview: 0 };

  it("reports nothing when the recorded counts agree", () => {
    expect(findCountDrift({ ...derived }, derived)).toEqual([]);
  });

  it("reports only the keys that disagree", () => {
    const drift = findCountDrift({ ...derived, urgent: 5 }, derived);

    expect(drift).toEqual([{ key: "urgent", stated: 5, derived: 2 }]);
  });

  it("ignores keys the analysis file omitted", () => {
    expect(findCountDrift({ analyzed: 3 }, derived)).toEqual([]);
  });

  it("reports nothing when there are no recorded counts at all", () => {
    expect(findCountDrift(undefined, derived)).toEqual([]);
  });
});

describe("flattenActions", () => {
  it("returns one row per obligation, not per message", () => {
    const messages = [
      makeInboxMessage({
        id: "reactconf",
        actions: [
          { what: "Send the slides", deadline: null },
          { what: "Book the travel", deadline: null },
        ],
      }),
    ];

    expect(flattenActions(messages)).toHaveLength(2);
  });

  it("sorts by priority before deadline", () => {
    const messages = [
      makeInboxMessage({
        id: "low",
        priority: "low",
        actions: [{ what: "Low but due soon", deadline: "2026-08-01" }],
      }),
      makeInboxMessage({
        id: "urgent",
        priority: "urgent",
        actions: [{ what: "Urgent and undated", deadline: null }],
      }),
    ];

    expect(flattenActions(messages).map((f) => f.action.what)).toEqual([
      "Urgent and undated",
      "Low but due soon",
    ]);
  });

  it("puts the earliest deadline first within one priority", () => {
    const messages = [
      makeInboxMessage({
        id: "later",
        priority: "high",
        actions: [{ what: "Later", deadline: "2026-08-20" }],
      }),
      makeInboxMessage({
        id: "sooner",
        priority: "high",
        actions: [{ what: "Sooner", deadline: "2026-08-11" }],
      }),
    ];

    expect(flattenActions(messages).map((f) => f.action.what)).toEqual(["Sooner", "Later"]);
  });

  it("sorts undated actions after dated ones at the same priority", () => {
    const messages = [
      makeInboxMessage({
        id: "undated",
        priority: "high",
        actions: [{ what: "Undated", deadline: null }],
      }),
      makeInboxMessage({
        id: "dated",
        priority: "high",
        actions: [{ what: "Dated", deadline: "2026-08-11" }],
      }),
    ];

    expect(flattenActions(messages).map((f) => f.action.what)).toEqual(["Dated", "Undated"]);
  });

  it("returns nothing when no message carries an action", () => {
    expect(flattenActions([makeInboxMessage({ actions: [] })])).toEqual([]);
  });
});

describe("tallyCategories", () => {
  it("prefers the recorded tallies, largest first", () => {
    const recorded = [
      { name: "fyi", count: 14 },
      { name: "noise", count: 21 },
    ];

    expect(tallyCategories([], recorded)).toEqual([
      { name: "noise", count: 21 },
      { name: "fyi", count: 14 },
    ]);
  });

  it("counts from the messages when the analysis file omits categories", () => {
    const messages = [
      makeInboxMessage({ id: "a", category: "noise" }),
      makeInboxMessage({ id: "b", category: "noise" }),
      makeInboxMessage({ id: "c", category: "action" }),
    ];

    expect(tallyCategories(messages)).toEqual([
      { name: "noise", count: 2 },
      { name: "action", count: 1 },
    ]);
  });

  it("does not mutate the recorded array while sorting", () => {
    const recorded = [
      { name: "fyi", count: 1 },
      { name: "noise", count: 9 },
    ];
    tallyCategories([], recorded);

    expect(recorded[0].name).toBe("fyi");
  });
});

describe("countDeadlines and earliestDeadline", () => {
  it("counts only the actions that state a deadline", () => {
    const messages = [
      makeInboxMessage({
        actions: [
          { what: "Dated", deadline: "2026-08-11" },
          { what: "Undated", deadline: null },
        ],
      }),
    ];

    expect(countDeadlines(messages)).toBe(1);
  });

  it("returns the earliest deadline across a message's actions", () => {
    const message = makeInboxMessage({
      actions: [
        { what: "Later", deadline: "2026-08-20" },
        { what: "Sooner", deadline: "2026-08-11" },
      ],
    });

    expect(earliestDeadline(message)).toBe("2026-08-11");
  });

  it("returns null when nothing is dated", () => {
    expect(
      earliestDeadline(makeInboxMessage({ actions: [{ what: "X", deadline: null }] })),
    ).toBeNull();
  });
});

describe("senderLabel", () => {
  it("prefers the human name", () => {
    expect(
      senderLabel(makeInboxMessage({ from: { name: "Dana", address: "d@example.com" } })),
    ).toBe("Dana");
  });

  it("falls back to the address when there is no name", () => {
    expect(senderLabel(makeInboxMessage({ from: { name: "", address: "d@example.com" } }))).toBe(
      "d@example.com",
    );
  });
});

describe("formatTimestamp", () => {
  it("renders an em dash for a missing value", () => {
    expect(formatTimestamp(null)).toBe("—");
    expect(formatTimestamp(undefined)).toBe("—");
    expect(formatTimestamp("")).toBe("—");
  });

  it("returns the raw string for an unparseable value rather than throwing", () => {
    expect(formatTimestamp("not a date")).toBe("not a date");
  });
});

describe("formatRelativeTime", () => {
  const now = new Date("2026-08-08T12:00:00Z");

  it("reports never when there is no timestamp", () => {
    expect(formatRelativeTime(null, now)).toBe("never");
  });

  it("reports seconds-old timestamps as just now", () => {
    expect(formatRelativeTime(new Date("2026-08-08T11:59:30Z"), now)).toBe("just now");
  });

  it("reports minutes and hours", () => {
    expect(formatRelativeTime(new Date("2026-08-08T11:57:00Z"), now)).toBe("3 min ago");
    expect(formatRelativeTime(new Date("2026-08-08T09:00:00Z"), now)).toBe("3 hr ago");
  });
});
