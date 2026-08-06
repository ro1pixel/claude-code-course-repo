import { describe, it, expect } from "vitest";
import {
  DEFAULT_USER_FILTERS,
  filterUsers,
  parseAgeBound,
  type UserFilters,
} from "@/lib/user-filters";
import { makeUser } from "@/test/factories";

function filters(overrides: Partial<UserFilters> = {}): UserFilters {
  return { ...DEFAULT_USER_FILTERS, ...overrides };
}

describe("parseAgeBound", () => {
  it("treats an empty string as no bound", () => {
    expect(parseAgeBound("")).toBeNull();
  });

  it("treats a whitespace-only string as no bound", () => {
    expect(parseAgeBound("   ")).toBeNull();
  });

  it("treats non-numeric input as no bound", () => {
    expect(parseAgeBound("abc")).toBeNull();
  });

  it("treats 'Infinity' as no bound", () => {
    expect(parseAgeBound("Infinity")).toBeNull();
  });

  it("parses a plain number", () => {
    expect(parseAgeBound("30")).toBe(30);
  });

  it("parses a number with surrounding whitespace", () => {
    expect(parseAgeBound(" 30 ")).toBe(30);
  });

  it("preserves 0 as a real bound, not null", () => {
    expect(parseAgeBound("0")).toBe(0);
  });

  it("parses decimal input", () => {
    expect(parseAgeBound("3.5")).toBe(3.5);
  });

  it("parses negative input", () => {
    expect(parseAgeBound("-5")).toBe(-5);
  });
});

describe("filterUsers", () => {
  const users = [
    makeUser({ id: 1, name: "Dan Cohen", role: "admin", active: true, age: 8 }),
    makeUser({ id: 2, name: "dana lee", role: "editor", active: false, age: 25 }),
    makeUser({ id: 3, name: "Sam Park", role: "viewer", active: true, age: 30 }),
    makeUser({ id: 4, name: "Alex Kim", role: "viewer", active: false, age: 41 }),
    makeUser({ id: 5, name: "Robin Fox", role: "editor", active: true, age: 41 }),
    makeUser({ id: 6, name: "Jamie Lin", role: "admin", active: false, age: 105 }),
  ];

  it("returns every user with the default filters", () => {
    expect(filterUsers(users, DEFAULT_USER_FILTERS)).toHaveLength(users.length);
  });

  it("returns an empty array for an empty input array", () => {
    expect(filterUsers([], DEFAULT_USER_FILTERS)).toEqual([]);
  });

  it("returns a new array and does not mutate the input", () => {
    const result = filterUsers(users, DEFAULT_USER_FILTERS);
    expect(result).not.toBe(users);
    expect(users).toHaveLength(6);
  });

  it("preserves input order", () => {
    const result = filterUsers(users, filters({ role: "admin" }));
    expect(result.map((u) => u.id)).toEqual([1, 6]);
  });

  it("matches a substring of the name", () => {
    const result = filterUsers(users, filters({ query: "Coh" }));
    expect(result.map((u) => u.name)).toEqual(["Dan Cohen"]);
  });

  it("matches everything with an empty query", () => {
    expect(filterUsers(users, filters({ query: "" }))).toHaveLength(users.length);
  });

  it("returns nothing when the query has no match", () => {
    expect(filterUsers(users, filters({ query: "zzz" }))).toEqual([]);
  });

  it("matches names case-insensitively", () => {
    expect(filterUsers(users, filters({ query: "dan" })).map((u) => u.name)).toEqual([
      "Dan Cohen",
      "dana lee",
    ]);
    expect(filterUsers(users, filters({ query: "DAN" })).map((u) => u.name)).toEqual([
      "Dan Cohen",
      "dana lee",
    ]);
  });

  it("does not throw and returns all users when query is not a string", () => {
    const result = filterUsers(users, filters({ query: undefined as unknown as string }));
    expect(result).toHaveLength(users.length);
  });

  it("excludes users with a non-string name instead of throwing when a query is active", () => {
    const withBadName = [...users, makeUser({ id: 7, name: undefined as unknown as string })];
    const result = filterUsers(withBadName, filters({ query: "dan" }));
    expect(result.map((u) => u.id)).toEqual([1, 2]);
  });

  it("filters by role", () => {
    expect(filterUsers(users, filters({ role: "admin" })).map((u) => u.id)).toEqual([1, 6]);
    expect(filterUsers(users, filters({ role: "editor" })).map((u) => u.id)).toEqual([2, 5]);
    expect(filterUsers(users, filters({ role: "viewer" })).map((u) => u.id)).toEqual([3, 4]);
  });

  it("filters by status", () => {
    expect(filterUsers(users, filters({ status: "active" })).map((u) => u.id)).toEqual([1, 3, 5]);
    expect(filterUsers(users, filters({ status: "inactive" })).map((u) => u.id)).toEqual([2, 4, 6]);
  });

  it("applies an inclusive minAge bound", () => {
    const result = filterUsers(users, filters({ minAge: 30 }));
    expect(result.map((u) => u.id)).toEqual([3, 4, 5, 6]);
  });

  it("applies an inclusive maxAge bound", () => {
    const result = filterUsers(users, filters({ maxAge: 30 }));
    expect(result.map((u) => u.id)).toEqual([1, 2, 3]);
  });

  it("applies minAge and maxAge together", () => {
    const result = filterUsers(users, filters({ minAge: 25, maxAge: 41 }));
    expect(result.map((u) => u.id)).toEqual([2, 3, 4, 5]);
  });

  it("returns nothing when minAge exceeds maxAge", () => {
    expect(filterUsers(users, filters({ minAge: 50, maxAge: 10 }))).toEqual([]);
  });

  it("honours a minAge of 0 as a real bound", () => {
    expect(filterUsers(users, filters({ minAge: 0 }))).toHaveLength(users.length);
  });

  it("combines all filters with AND", () => {
    const result = filterUsers(users, {
      query: "Robin",
      role: "editor",
      status: "active",
      minAge: 40,
      maxAge: 50,
    });
    expect(result.map((u) => u.id)).toEqual([5]);
  });
});
