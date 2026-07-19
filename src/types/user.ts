export type UserRole = "admin" | "editor" | "viewer";

export interface User {
  id: number;
  name: string;
  email: string;
  age: number;
  role: UserRole;
  lastLogin: string; // ISO date string
  active: boolean;
}
