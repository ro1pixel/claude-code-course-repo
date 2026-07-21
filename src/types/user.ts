export type UserRole = "admin" | "editor" | "viewer";

export type Department =
  | "Engineering"
  | "Sales"
  | "Marketing"
  | "Support"
  | "Product"
  | "Finance"
  | "HR";

export type Plan = "free" | "pro" | "enterprise";

export interface User {
  id: number;
  name: string;
  email: string;
  age: number;
  role: UserRole;
  lastLogin: string; // ISO date string
  active: boolean;
  // Org dimensions
  department: Department;
  country: string;
  jobTitle: string;
  // Lifecycle
  signupDate: string; // ISO date string
  churned: boolean;
  // Activity metrics
  loginsPerWeek: number;
  sessionsLast30Days: number;
  avgSessionMinutes: number;
  // Business metrics
  plan: Plan;
  monthlySpend: number; // USD per month; 0 on the free plan
}
