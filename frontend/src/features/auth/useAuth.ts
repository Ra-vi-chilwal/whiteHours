import { create } from "zustand";
import type { User } from "../../lib/types";

/**
 * - "checking": app just loaded; we're asking /auth/refresh whether the refresh cookie is still valid.
 * - "authenticated": we hold an access token in memory.
 * - "anonymous": no session.
 */
export type AuthStatus = "checking" | "authenticated" | "anonymous";

type AuthState = {
  status: AuthStatus;
  token: string | null;
  user: User | null;
  signIn: (token: string, user: User) => void;
  setToken: (token: string) => void;
  setUser: (user: User) => void;
  signOut: () => void;
};

// Older builds kept the token in localStorage. Clear it so it can't be read by injected scripts.
try {
  localStorage.removeItem("ipc.token");
} catch {
  /* storage blocked */
}

/**
 * The access token lives in memory only. The refresh token is an httpOnly cookie that
 * JS can't read; after a reload, `restoreSession()` swaps it for a fresh access token.
 */
export const useAuth = create<AuthState>((set) => ({
  status: "checking",
  token: null,
  user: null,
  signIn: (token, user) => set({ status: "authenticated", token, user }),
  setToken: (token) => set({ token }),
  setUser: (user) => set({ user }),
  signOut: () => set({ status: "anonymous", token: null, user: null }),
}));
