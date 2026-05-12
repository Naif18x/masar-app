import React, { createContext, useContext, useEffect, useState } from "react";

export interface AuthUser {
  id: number;
  name: string;
  username?: string | null;
  email: string;
  role: "manager" | "member";
  companyId?: number | null;
  customRoleId?: number | null;
  teamId?: number | null;
  avatarUrl?: string | null;
  permissions?: string[];
}

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  permissions: string[];
  hasPermission: (p: string) => boolean;
  login: (email: string, password: string) => Promise<AuthUser>;
  register: (name: string, username: string, email: string, password: string, accountType: "manager" | "member", companyName?: string) => Promise<AuthUser>;
  logout: () => Promise<void>;
  updateProfile: (data: { name?: string; email?: string; avatarUrl?: string; username?: string }) => Promise<void>;
  updatePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

export async function apiFetch(path: string, opts?: RequestInit) {
  const res = await fetch(`${BASE}${path}`, {
    ...opts,
    credentials: "include",
    headers: { "Content-Type": "application/json", ...opts?.headers },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as { error?: string }).error ?? "خطأ غير معروف");
  return data;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = async () => {
    try {
      const d = await apiFetch("/api/auth/me") as { user: AuthUser };
      setUser(d.user);
    } catch {
      setUser(null);
    }
  };

  useEffect(() => {
    refreshUser().finally(() => setLoading(false));
  }, []);

  const login = async (email: string, password: string) => {
    const d = await apiFetch("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }) as { user: AuthUser };
    setUser(d.user);
    return d.user;
  };

  const register = async (name: string, username: string, email: string, password: string, accountType: "manager" | "member", companyName?: string) => {
    const d = await apiFetch("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({ name, username, email, password, accountType, companyName }),
    }) as { user: AuthUser };
    setUser(d.user);
    return d.user;
  };

  const logout = async () => {
    await apiFetch("/api/auth/logout", { method: "POST" });
    setUser(null);
  };

  const updateProfile = async (data: { name?: string; email?: string; avatarUrl?: string; username?: string }) => {
    const d = await apiFetch("/api/auth/profile", {
      method: "PATCH",
      body: JSON.stringify(data),
    }) as { user: AuthUser };
    setUser(d.user);
  };

  const updatePassword = async (currentPassword: string, newPassword: string) => {
    await apiFetch("/api/auth/password", {
      method: "PATCH",
      body: JSON.stringify({ currentPassword, newPassword }),
    });
  };

  const permissions = user?.permissions ?? [];

  const hasPermission = (p: string) => {
    if (!user) return false;
    if (user.role === "manager") return true;
    return permissions.includes(p);
  };

  return (
    <AuthContext.Provider value={{ user, loading, permissions, hasPermission, login, register, logout, updateProfile, updatePassword, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
