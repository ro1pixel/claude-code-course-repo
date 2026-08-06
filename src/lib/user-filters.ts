import type { User, UserRole } from "@/types/user";

/** `"all"` is the sentinel for "no role constraint". */
export type RoleFilter = UserRole | "all";

/** `"all"` is the sentinel for "no active/inactive constraint". */
export type StatusFilter = "all" | "active" | "inactive";

export interface UserFilters {
  /** Substring matched against the user's name. */
  query: string;
  role: RoleFilter;
  status: StatusFilter;
  /** Inclusive lower bound on age; `null` means "no lower bound". */
  minAge: number | null;
  /** Inclusive upper bound on age; `null` means "no upper bound". */
  maxAge: number | null;
}

export const DEFAULT_USER_FILTERS: UserFilters = {
  query: "",
  role: "all",
  status: "all",
  minAge: null,
  maxAge: null,
};

/**
 * Converts the raw string from a numeric age input into a bound.
 * Empty/whitespace/non-numeric input means "no bound" (`null`); the empty
 * string is checked before `Number()` since `Number("") === 0`.
 */
export function parseAgeBound(raw: string): number | null {
  const trimmed = raw.trim();
  if (trimmed === "") return null;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : null;
}

/**
 * Filters users by name, role, active status and age range.
 * All active filters are combined with AND. Input order is preserved and the
 * input array is never mutated. Sorting is deliberately NOT handled here.
 */
export function filterUsers(users: User[], filters: UserFilters): User[] {
  const { query, role, status, minAge, maxAge } = filters;

  const normalizedQuery = typeof query === "string" ? query.toLowerCase() : "";

  return users.filter((u) => {
    if (normalizedQuery !== "") {
      if (typeof u.name !== "string") return false;
      if (!u.name.toLowerCase().includes(normalizedQuery)) return false;
    }
    if (role !== "all" && u.role !== role) return false;
    if (status !== "all" && u.active !== (status === "active")) return false;
    if (minAge !== null && u.age < minAge) return false;
    if (maxAge !== null && u.age > maxAge) return false;
    return true;
  });
}
