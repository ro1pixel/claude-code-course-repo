import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { UsersPage } from "@/pages/UsersPage";
import { makeUser } from "@/test/factories";
import type { User } from "@/types/user";

const mockUseUsers = vi.hoisted(() => vi.fn());

vi.mock("@/hooks/useUsers", () => ({
  useUsers: mockUseUsers,
}));

function setUsers(data: User[], overrides: { loading?: boolean; error?: string | null } = {}) {
  mockUseUsers.mockReturnValue({ data, loading: false, error: null, ...overrides });
}

beforeEach(() => {
  mockUseUsers.mockReset();
});

/** Names in the currently rendered body rows (header row dropped). */
function rowNames(): string[] {
  return within(screen.getByRole("table"))
    .getAllByRole("row")
    .slice(1)
    .map((row) => within(row).getAllByRole("cell")[0]?.textContent ?? "");
}

const USERS: User[] = [
  makeUser({ id: 1, name: "Dan Cohen", role: "admin", active: true, age: 25 }),
  makeUser({ id: 2, name: "Sam Park", role: "editor", active: false, age: 41 }),
  makeUser({ id: 3, name: "Alex Kim", role: "viewer", active: true, age: 55 }),
];

/** Ages chosen so a lexicographic (string) sort would misorder them (e.g. "41" < "9"). */
const AGE_SORT_USERS: User[] = [
  makeUser({ id: 1, name: "Dan Cohen", age: 41 }),
  makeUser({ id: 2, name: "Sam Park", age: 9 }),
  makeUser({ id: 3, name: "Alex Kim", age: 100 }),
];

describe("UsersPage", () => {
  it("renders every user when no filter is applied", () => {
    setUsers(USERS);
    render(<UsersPage />);
    expect(rowNames()).toEqual(["Alex Kim", "Dan Cohen", "Sam Park"]);
  });

  it("has default control values", () => {
    setUsers(USERS);
    render(<UsersPage />);
    expect(screen.getByLabelText("User access")).toHaveValue("all");
    expect(screen.getByLabelText("Status")).toHaveValue("all");
    expect(screen.getByLabelText("Min age")).toHaveValue(null);
    expect(screen.getByLabelText("Max age")).toHaveValue(null);
  });

  it("filters by role", async () => {
    const user = userEvent.setup();
    setUsers(USERS);
    render(<UsersPage />);

    await user.selectOptions(screen.getByLabelText("User access"), "admin");
    expect(rowNames()).toEqual(["Dan Cohen"]);
  });

  it("filters by status", async () => {
    const user = userEvent.setup();
    setUsers(USERS);
    render(<UsersPage />);

    await user.selectOptions(screen.getByLabelText("Status"), "inactive");
    expect(rowNames()).toEqual(["Sam Park"]);
  });

  it("filters by min age", async () => {
    const user = userEvent.setup();
    setUsers(USERS);
    render(<UsersPage />);

    await user.type(screen.getByLabelText("Min age"), "40");
    expect(rowNames()).toEqual(["Alex Kim", "Sam Park"]);
  });

  it("filters by max age", async () => {
    const user = userEvent.setup();
    setUsers(USERS);
    render(<UsersPage />);

    await user.type(screen.getByLabelText("Max age"), "41");
    expect(rowNames()).toEqual(["Dan Cohen", "Sam Park"]);
  });

  it("filters by min and max age together", async () => {
    const user = userEvent.setup();
    setUsers(USERS);
    render(<UsersPage />);

    await user.type(screen.getByLabelText("Min age"), "30");
    await user.type(screen.getByLabelText("Max age"), "50");
    expect(rowNames()).toEqual(["Sam Park"]);
  });

  it("combines search, role and age filters", async () => {
    const user = userEvent.setup();
    setUsers(USERS);
    render(<UsersPage />);

    await user.type(screen.getByLabelText("Search"), "Alex");
    await user.selectOptions(screen.getByLabelText("User access"), "viewer");
    await user.type(screen.getByLabelText("Min age"), "50");
    expect(rowNames()).toEqual(["Alex Kim"]);
  });

  it("shows an empty state when filters exclude everything", async () => {
    const user = userEvent.setup();
    setUsers(USERS);
    render(<UsersPage />);

    await user.type(screen.getByLabelText("Min age"), "999");
    expect(screen.getByText("No users found.")).toBeInTheDocument();
  });

  it("restores the full list when a filter is cleared", async () => {
    const user = userEvent.setup();
    setUsers(USERS);
    render(<UsersPage />);

    await user.type(screen.getByLabelText("Min age"), "40");
    expect(rowNames()).toEqual(["Alex Kim", "Sam Park"]);

    await user.clear(screen.getByLabelText("Min age"));
    expect(rowNames()).toEqual(["Alex Kim", "Dan Cohen", "Sam Park"]);
  });

  it("shows skeletons instead of the table while loading, but still renders the filter bar", () => {
    setUsers([], { loading: true });
    render(<UsersPage />);

    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(screen.getByLabelText("User access")).toBeInTheDocument();
  });

  it("shows an error message when loading fails", () => {
    setUsers([], { error: "boom" });
    render(<UsersPage />);

    expect(screen.getByText(/Failed to load users: boom/)).toBeInTheDocument();
  });

  it("sorts by age numerically, not lexicographically", async () => {
    const user = userEvent.setup();
    setUsers(AGE_SORT_USERS);
    render(<UsersPage />);

    await user.click(screen.getByRole("button", { name: /Age/i }));
    expect(rowNames()).toEqual(["Sam Park", "Dan Cohen", "Alex Kim"]);

    await user.click(screen.getByRole("button", { name: /Age/i }));
    expect(rowNames()).toEqual(["Alex Kim", "Dan Cohen", "Sam Park"]);
  });

  it("search is case-insensitive", async () => {
    const user = userEvent.setup();
    setUsers(USERS);
    render(<UsersPage />);

    await user.type(screen.getByLabelText("Search"), "dan");
    expect(rowNames()).toEqual(["Dan Cohen"]);

    await user.clear(screen.getByLabelText("Search"));
    await user.type(screen.getByLabelText("Search"), "DAN");
    expect(rowNames()).toEqual(["Dan Cohen"]);
  });
});
