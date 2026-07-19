import { useEffect, useState } from "react";
import { fetchUsers } from "@/lib/api";
import type { User } from "@/types/user";

interface UseUsersResult {
  data: User[];
  loading: boolean;
  error: string | null;
}

/**
 * Loads the list of users from the API and exposes loading/error state.
 * UsersPage and DashboardPage both consume this hook.
 */
export function useUsers(): UseUsersResult {
  const [data, setData] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    setLoading(true);
    fetchUsers()
      .then((users) => {
        if (!cancelled) {
          setData(users);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load users");
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  return { data, loading, error };
}
