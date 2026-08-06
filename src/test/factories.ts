import type { User } from "@/types/user";

const BASE_USER: User = {
  id: 1,
  name: "Base User",
  email: "base@acme.io",
  age: 30,
  role: "viewer",
  lastLogin: "2026-01-01",
  active: true,
  department: "Engineering",
  country: "Germany",
  jobTitle: "Engineer",
  signupDate: "2024-01-01",
  churned: false,
  loginsPerWeek: 5,
  sessionsLast30Days: 20,
  avgSessionMinutes: 15,
  plan: "free",
  monthlySpend: 0,
};

export function makeUser(overrides: Partial<User> = {}): User {
  return { ...BASE_USER, ...overrides };
}
