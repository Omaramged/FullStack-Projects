import { apiFetch } from "./api";
export interface AuthUser { id: string; _id?: string; name: string; username: string; email: string; avatar?: string; bio?: string; lastSeen?: string; createdAt?: string; }
export async function register(input: { name: string; username: string; email: string; password: string }) {
  return apiFetch<{ success: boolean; data: AuthUser }>("/auth/register", { method: "POST", body: JSON.stringify(input) });
}
export async function login(email: string, password: string) {
  return apiFetch<{ success: boolean; data: AuthUser }>("/auth/login", { method: "POST", body: JSON.stringify({ email, password }) });
}
export async function logout() { return apiFetch("/auth/logout", { method: "POST" }); }
export async function me() { return apiFetch<{ success: boolean; data: AuthUser | null }>("/auth/me"); }
export async function updateProfile(data: Record<string, unknown>) { return apiFetch("/auth/profile", { method: "PUT", body: JSON.stringify(data) }); }
export async function changePassword(currentPassword: string, newPassword: string) { return apiFetch("/auth/change-password", { method: "PUT", body: JSON.stringify({ currentPassword, newPassword }) }); }