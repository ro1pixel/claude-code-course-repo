import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import type { User } from "@/types/user";

// Every field on the User record, with its type and what it means.
const FIELD_REFERENCE: { field: keyof User; type: string; description: string }[] = [
  { field: "id", type: "number", description: "Unique user id" },
  { field: "name", type: "string", description: "Full name" },
  { field: "email", type: "string", description: "Work email address" },
  { field: "age", type: "number", description: "Age in years" },
  { field: "role", type: '"admin" | "editor" | "viewer"', description: "Permission level in the app" },
  { field: "lastLogin", type: "string (ISO date)", description: "Most recent login date" },
  { field: "active", type: "boolean", description: "Whether the account is currently active" },
  { field: "department", type: "Department", description: "Engineering, Sales, Marketing, Support, Product, Finance, or HR" },
  { field: "country", type: "string", description: "Country the user works from" },
  { field: "jobTitle", type: "string", description: "Job title within the department" },
  { field: "signupDate", type: "string (ISO date)", description: "When the user signed up" },
  { field: "churned", type: "boolean", description: "Whether the user has churned" },
  { field: "loginsPerWeek", type: "number", description: "Average logins per week" },
  { field: "sessionsLast30Days", type: "number", description: "Sessions in the last 30 days" },
  { field: "avgSessionMinutes", type: "number", description: "Average session length in minutes" },
  { field: "plan", type: '"free" | "pro" | "enterprise"', description: "Subscription plan" },
  { field: "monthlySpend", type: "number", description: "Monthly spend in USD (0 on the free plan)" },
];

const COLUMNS = FIELD_REFERENCE.map((f) => f.field);

function formatCell(value: User[keyof User]): string {
  if (typeof value === "boolean") return value ? "true" : "false";
  return String(value);
}

export function DataPage() {
  const { data: users, loading, error } = useUsers();

  if (error) {
    return <p className="text-destructive">Failed to load users: {error}</p>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Data</h1>
        <p className="text-muted-foreground">
          The raw user dataset — every field and every record, so you can see what&apos;s available
          to build reports from.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Field reference</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-x-8 gap-y-2 sm:grid-cols-2">
            {FIELD_REFERENCE.map(({ field, type, description }) => (
              <div key={field} className="flex items-baseline gap-2 text-sm">
                <code className="shrink-0 rounded bg-muted px-1.5 py-0.5 font-mono text-xs">
                  {field}
                </code>
                <span className="shrink-0 text-xs text-muted-foreground">{type}</span>
                <span className="truncate text-muted-foreground" title={description}>
                  {description}
                </span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {loading ? (
        <div className="space-y-2">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-10 w-full" />
          ))}
        </div>
      ) : (
        <div className="space-y-2">
          <Badge variant="secondary">{users.length} records</Badge>
          <div className="overflow-x-auto rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  {COLUMNS.map((col) => (
                    <TableHead key={col} className="whitespace-nowrap">
                      {col}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {users.map((user) => (
                  <TableRow key={user.id}>
                    {COLUMNS.map((col) => (
                      <TableCell key={col} className="whitespace-nowrap">
                        {formatCell(user[col])}
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </div>
      )}
    </div>
  );
}
