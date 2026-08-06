import { useMemo, useState } from "react";
import { ArrowUpDown } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useUsers } from "@/hooks/useUsers";
import { cn } from "@/lib/utils";
import { filterUsers, parseAgeBound } from "@/lib/user-filters";
import type { RoleFilter, StatusFilter } from "@/lib/user-filters";
import type { User } from "@/types/user";

type SortKey = "name" | "email" | "age" | "role";
type SortDir = "asc" | "desc";

const COLUMNS: { key: SortKey; label: string }[] = [
  { key: "name", label: "Name" },
  { key: "email", label: "Email" },
  { key: "age", label: "Age" },
  { key: "role", label: "Role" },
];

const SELECT_CLASS =
  "h-9 w-full min-w-0 cursor-pointer rounded-md border border-input bg-transparent px-3 py-1 " +
  "text-base text-foreground shadow-xs transition-[color,box-shadow] outline-none " +
  "disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 md:text-sm " +
  "dark:bg-input/30 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50";

export function UsersPage() {
  const { data: users, loading, error } = useUsers();
  const [query, setQuery] = useState("");
  const [role, setRole] = useState<RoleFilter>("all");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [minAgeInput, setMinAgeInput] = useState("");
  const [maxAgeInput, setMaxAgeInput] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("name");
  const [sortDir, setSortDir] = useState<SortDir>("asc");

  // Filter users by the search query and the active role/status/age filters.
  const filtered = useMemo(
    () =>
      filterUsers(users, {
        query,
        role,
        status,
        minAge: parseAgeBound(minAgeInput),
        maxAge: parseAgeBound(maxAgeInput),
      }),
    [users, query, role, status, minAgeInput, maxAgeInput],
  );

  // Sort the filtered users by the active column and direction.
  const sorted = useMemo(() => {
    return [...filtered].sort((a, b) => {
      const av = a[sortKey];
      const bv = b[sortKey];
      const cmp =
        typeof av === "number" && typeof bv === "number"
          ? av - bv
          : String(av).localeCompare(String(bv));
      return sortDir === "asc" ? cmp : -cmp;
    });
  }, [filtered, sortKey, sortDir]);

  function toggleSort(key: SortKey) {
    if (key === sortKey) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir("asc");
    }
  }

  if (error) {
    return <p className="text-destructive">Failed to load users: {error}</p>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Users</h1>
        <p className="text-muted-foreground">Search and sort your team members.</p>
      </div>

      <div className="flex flex-wrap items-end gap-4">
        <div className="space-y-2">
          <Label htmlFor="user-search">Search</Label>
          <Input
            id="user-search"
            placeholder="Search by name..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-56"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="role-filter">User access</Label>
          <select
            id="role-filter"
            value={role}
            onChange={(e) => setRole(e.target.value as RoleFilter)}
            className={cn(SELECT_CLASS, "w-44")}
          >
            <option value="all">All roles</option>
            <option value="admin">Admin</option>
            <option value="editor">Editor</option>
            <option value="viewer">Viewer</option>
          </select>
        </div>

        <div className="space-y-2">
          <Label htmlFor="status-filter">Status</Label>
          <select
            id="status-filter"
            value={status}
            onChange={(e) => setStatus(e.target.value as StatusFilter)}
            className={cn(SELECT_CLASS, "w-44")}
          >
            <option value="all">All statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </div>

        <div className="space-y-2">
          <Label htmlFor="min-age">Min age</Label>
          <Input
            id="min-age"
            type="number"
            inputMode="numeric"
            min={0}
            placeholder="Any"
            value={minAgeInput}
            onChange={(e) => setMinAgeInput(e.target.value)}
            className="w-24"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="max-age">Max age</Label>
          <Input
            id="max-age"
            type="number"
            inputMode="numeric"
            min={0}
            placeholder="Any"
            value={maxAgeInput}
            onChange={(e) => setMaxAgeInput(e.target.value)}
            className="w-24"
          />
        </div>
      </div>

      {loading ? (
        <div className="space-y-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-10 w-full" />
          ))}
        </div>
      ) : (
        <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                {COLUMNS.map((col) => (
                  <TableHead key={col.key}>
                    <button
                      type="button"
                      onClick={() => toggleSort(col.key)}
                      className="flex items-center gap-1 font-medium hover:text-foreground"
                    >
                      {col.label}
                      <ArrowUpDown className="size-3.5 text-muted-foreground" />
                    </button>
                  </TableHead>
                ))}
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sorted.map((user: User) => (
                <TableRow key={user.id}>
                  <TableCell className="font-medium">{user.name}</TableCell>
                  <TableCell className="text-muted-foreground">{user.email}</TableCell>
                  <TableCell>{user.age}</TableCell>
                  <TableCell>
                    <Badge variant="secondary">{user.role}</Badge>
                  </TableCell>
                  <TableCell>
                    <Badge variant={user.active ? "default" : "outline"}>
                      {user.active ? "Active" : "Inactive"}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))}
              {sorted.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center text-muted-foreground">
                    No users found.
                  </TableCell>
                </TableRow>
              ) : null}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
