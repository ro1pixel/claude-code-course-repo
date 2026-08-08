import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { InboxPage } from "@/pages/InboxPage";
import { makeInboxAnalysis, makeInboxMessage } from "@/test/factories";
import type { UseInboxAnalysisResult } from "@/hooks/useInboxAnalysis";

const mockUseInboxAnalysis = vi.hoisted(() => vi.fn());

vi.mock("@/hooks/useInboxAnalysis", () => ({
  useInboxAnalysis: mockUseInboxAnalysis,
}));

const refresh = vi.fn();
const setAutoRefresh = vi.fn();

function setState(overrides: Partial<UseInboxAnalysisResult> = {}) {
  mockUseInboxAnalysis.mockReturnValue({
    data: null,
    loading: false,
    error: null,
    empty: false,
    running: false,
    available: true,
    lastFetched: new Date("2026-08-08T09:15:00Z"),
    refresh,
    autoRefresh: false,
    setAutoRefresh,
    ...overrides,
  } satisfies UseInboxAnalysisResult);
}

beforeEach(() => {
  mockUseInboxAnalysis.mockReset();
  refresh.mockReset();
  setAutoRefresh.mockReset();
});

/** The value rendered inside a StatCard, found by its title. */
function statValue(title: string): string {
  const heading = screen.getByText(title);
  const card = heading.closest("[data-slot='card']");
  if (!card) throw new Error(`No card found for ${title}`);
  return within(card as HTMLElement).getByText(/^\d+$/).textContent ?? "";
}

const MESSAGES = [
  makeInboxMessage({
    id: "urgent-1",
    subject: "Countersign the Northwind MSA",
    category: "action",
    priority: "urgent",
    actions: [{ what: "Countersign the Northwind MSA", deadline: "2026-08-09" }],
  }),
  makeInboxMessage({
    id: "review-1",
    subject: "Anyone still using the legacy metrics endpoint?",
    category: "fyi",
    priority: "normal",
    actions: [],
    needsReview: true,
    reviewReason: "Coin flip between action and fyi",
  }),
  makeInboxMessage({
    id: "noise-1",
    subject: "-פרסומת- מבצע סוף עונה",
    category: "noise",
    priority: "low",
    actions: [],
  }),
];

describe("InboxPage", () => {
  it("shows the first-run empty state when no analysis exists yet", () => {
    setState({ empty: true });
    render(<InboxPage />);

    expect(screen.getByText(/No inbox analysis yet/i)).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("points at the dev server, without an error banner, when the middleware is absent", () => {
    setState({ empty: true, available: false });
    render(<InboxPage />);

    expect(screen.getByText(/Start the app with/i)).toBeInTheDocument();
    // A built bundle is a missing capability, not a failed run.
    expect(screen.queryByText(/did not finish/i)).not.toBeInTheDocument();
  });

  it("renders the recomputed headline counts", () => {
    setState({ data: makeInboxAnalysis({ messages: MESSAGES }) });
    render(<InboxPage />);

    expect(statValue("Analyzed")).toBe("3");
    expect(statValue("Actionable")).toBe("1");
    expect(statValue("Urgent")).toBe("1");
    expect(statValue("Needs review")).toBe("1");
  });

  it("renders one table row per message", () => {
    setState({ data: makeInboxAnalysis({ messages: MESSAGES }) });
    render(<InboxPage />);

    // Header row plus one per message.
    expect(within(screen.getByRole("table")).getAllByRole("row")).toHaveLength(4);
    expect(screen.getAllByText("Countersign the Northwind MSA").length).toBeGreaterThan(0);
  });

  it("flags a mismatch when the analysis counts disagree with its own messages", () => {
    setState({
      data: makeInboxAnalysis({
        messages: MESSAGES,
        counts: { analyzed: 3, actionable: 1, urgent: 99, needsReview: 1 },
      }),
    });
    render(<InboxPage />);

    expect(screen.getByText(/Count mismatch/i)).toBeInTheDocument();
    expect(screen.getByText(/urgent = 1 \(the analysis file says 99\)/i)).toBeInTheDocument();
  });

  it("does not flag a mismatch when the counts agree", () => {
    setState({ data: makeInboxAnalysis({ messages: MESSAGES }) });
    render(<InboxPage />);

    expect(screen.queryByText(/Count mismatch/i)).not.toBeInTheDocument();
  });

  it("defaults auto-refresh to off and reports the toggle", async () => {
    setState({ data: makeInboxAnalysis({ messages: MESSAGES }) });
    render(<InboxPage />);

    const toggle = screen.getByLabelText("Auto-refresh (5 min)");
    expect(toggle).not.toBeChecked();

    await userEvent.click(toggle);
    expect(setAutoRefresh).toHaveBeenCalledWith(true);
  });

  it("triggers a skill run from the refresh button", async () => {
    setState({ data: makeInboxAnalysis({ messages: MESSAGES }) });
    render(<InboxPage />);

    await userEvent.click(screen.getByRole("button", { name: /Refresh now/i }));
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("disables the refresh button while a run is in flight", () => {
    setState({ data: makeInboxAnalysis({ messages: MESSAGES }), running: true });
    render(<InboxPage />);

    expect(screen.getByRole("button", { name: /Running skill/i })).toBeDisabled();
  });

  it("surfaces a failed run without hiding the existing analysis", () => {
    setState({
      data: makeInboxAnalysis({ messages: MESSAGES }),
      error: "The skill ran but wrote no inbox-analysis.json.",
    });
    render(<InboxPage />);

    expect(screen.getByText(/wrote no inbox-analysis.json/i)).toBeInTheDocument();
    // The last good analysis stays on screen so a failed refresh is not a wipe.
    expect(screen.getByRole("table")).toBeInTheDocument();
  });

  it("explains that refreshing needs the dev server when the middleware is absent", () => {
    setState({ data: makeInboxAnalysis({ messages: MESSAGES }), available: false });
    render(<InboxPage />);

    expect(screen.getByText(/only available under/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Refresh now/i })).toBeDisabled();
  });

  it("shows an empty actions message when nothing is actionable", () => {
    setState({
      data: makeInboxAnalysis({ messages: [makeInboxMessage({ actions: [] })] }),
    });
    render(<InboxPage />);

    expect(screen.getByText(/No actions were extracted/i)).toBeInTheDocument();
  });
});
