import { API_URL } from "../../lib/api";
import type { AuthResponse } from "../../lib/types";
import { useAuth } from "./useAuth";

/**
 * Session plumbing shared by api(), the SSE reader and the auth pages.
 *
 * The backend rotates the refresh token on every /auth/refresh and treats a reused one as
 * theft. So refreshes must never overlap: within a tab we share one in-flight promise, and
 * across tabs we take a Web Lock so the second tab waits and then sends the rotated cookie.
 */

let inFlight: Promise<boolean> | null = null;

async function callRefresh(): Promise<boolean> {
  try {
    const res = await fetch(`${API_URL}/auth/refresh`, { method: "POST", credentials: "include" });
    if (!res.ok) return false;
    const data = (await res.json()) as AuthResponse;
    useAuth.getState().signIn(data.access_token, data.user);
    return true;
  } catch {
    return false;
  }
}

function withCrossTabLock(fn: () => Promise<boolean>): Promise<boolean> {
  if (typeof navigator !== "undefined" && "locks" in navigator) {
    return navigator.locks.request("ipc-auth-refresh", fn);
  }
  return fn();
}

/** Trades the refresh cookie for a new access token. Resolves false when there is no valid session. */
export function refreshSession(): Promise<boolean> {
  if (!inFlight) {
    inFlight = withCrossTabLock(callRefresh).finally(() => {
      inFlight = null;
    });
  }
  return inFlight;
}

/** Runs once on boot: decides between "authenticated" and "anonymous". */
export async function restoreSession() {
  const ok = await refreshSession();
  if (!ok) useAuth.getState().signOut();
}

/* ---------- Cross-tab sign-out ---------- */

const channel = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel("ipc-auth") : null;
channel?.addEventListener("message", (e) => {
  if (e.data === "logout") useAuth.getState().signOut();
});

/** Revokes the refresh token on the server, then clears local state in this and other tabs. */
export async function logout() {
  try {
    await fetch(`${API_URL}/auth/logout`, { method: "POST", credentials: "include" });
  } catch {
    /* offline: the cookie still expires on its own; sign out locally anyway */
  }
  useAuth.getState().signOut();
  channel?.postMessage("logout");
}
