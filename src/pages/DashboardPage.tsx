import { Users, UserCheck, Activity, Shield } from "lucide-react";
import { StatCard } from "@/components/StatCard";
import { Skeleton } from "@/components/ui/skeleton";
import { useUsers } from "@/hooks/useUsers";

export function DashboardPage() {
  const { data: users, loading, error } = useUsers();

  if (error) {
    return <p className="text-destructive">Failed to load dashboard: {error}</p>;
  }

  const totalUsers = users.length;
  const activeUsers = users.filter((u) => u.active).length;
  const admins = users.filter((u) => u.role === "admin").length;
  const averageAge =
    totalUsers > 0 ? Math.round(users.reduce((sum, u) => sum + u.age, 0) / totalUsers) : 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
        <p className="text-muted-foreground">THIS IS THE BEST TEAM!!!</p>
      </div>

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-28 w-full" />
          ))}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard title="Total Users" value={totalUsers} icon={Users} />
          <StatCard
            title="Active Users"
            value={activeUsers}
            icon={UserCheck}
            hint={`${totalUsers - activeUsers} inactive`}
          />
          <StatCard title="Average Age" value={averageAge} icon={Activity} />
          <StatCard title="Admins" value={admins} icon={Shield} />
        </div>
      )}
    </div>
  );
}
