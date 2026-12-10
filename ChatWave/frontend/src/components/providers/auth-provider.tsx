"use client";
import { createContext, useCallback, useContext, useEffect, useState, ReactNode } from "react";
import { me as fetchMe, logout as apiLogout, type AuthUser } from "@/services/auth";
import { disconnectSocket } from "@/lib/socket";

interface Ctx { user: AuthUser | null; loading: boolean; refresh: () => Promise<void>; logout: () => Promise<void>; }
const AuthContext = createContext<Ctx | undefined>(undefined);
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const refresh = useCallback(async () => {
    try { const res = await fetchMe(); setUser(res.data ?? null); }
    catch { setUser(null); }
    finally { setLoading(false); }
  }, []);
  const logout = async () => { await apiLogout(); disconnectSocket(); setUser(null); };
  useEffect(() => { const t = setTimeout(() => { refresh(); }, 0); return () => clearTimeout(t); }, [refresh]);
  return <AuthContext.Provider value={{ user, loading, refresh, logout }}>{children}</AuthContext.Provider>;
}
export function useAuth() { const c = useContext(AuthContext); if (!c) throw new Error("useAuth outside provider"); return c; }