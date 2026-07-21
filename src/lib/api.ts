import type { User } from "@/types/user";
import { MOCK_USERS } from "@/lib/mock-users";

/**
 * Simulates fetching users from a backend, with a small artificial delay
 * so loading states are visible in the UI.
 */
export function fetchUsers(): Promise<User[]> {
  return new Promise((resolve) => {
    setTimeout(() => resolve(MOCK_USERS), 600);
  });
}
