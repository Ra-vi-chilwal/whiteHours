import { useAuth } from "../features/auth/useAuth";
import { refreshSession } from "../features/auth/session";
import type { ApiErrorBody } from "./types";

// Trailing "/" hata do, warna "https://x.vercel.app/" + "/auth" = "//auth" (404)
export const API_URL: string = (import.meta.env.VITE_API_URL || "http://localhost:8000").replace(/\/+$/, "");
export const USE_MOCKS = import.meta.env.VITE_USE_MOCKS === "true";

/**
 * Path prefixes that already exist on the real backend. With mocks on, these skip MSW and hit
 * the API; everything else stays mocked. Add a prefix here (via .env) as each feature ships.
 *   VITE_LIVE_ROUTES=/auth,/dashboard
 */
export const LIVE_ROUTES: string[] = (import.meta.env.VITE_LIVE_ROUTES ?? "")
  .split(",")
  .map((p: string) => p.trim())
  .filter(Boolean);

/** True when requests to `path` are answered by MSW rather than the real backend. */
export const isMocked = (path: string) => USE_MOCKS && !LIVE_ROUTES.some((p) => path === p || path.startsWith(`${p}/`));

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

const NETWORK_ERROR = "Couldn't reach the server. Check your connection and try again.";

/** Auth endpoints answer 401 for bad credentials or a dead cookie; refreshing won't help them. */
const isAuthEndpoint = (path: string) => path.startsWith("/auth/") && path !== "/auth/me";

/**
 * fetch() with the bearer token and the refresh cookie. On a 401 it refreshes once and retries;
 * if that fails too, the session is over and we send the user to /login.
 */
export async function authedFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const send = () => {
    const token = useAuth.getState().token;
    const headers = new Headers(init.headers);
    if (token) headers.set("Authorization", `Bearer ${token}`);
    return fetch(`${API_URL}${path}`, { ...init, headers, credentials: "include" });
  };

  let res = await send();
  if (res.status === 401 && !isAuthEndpoint(path)) {
    if (await refreshSession()) {
      res = await send();
    } else {
      useAuth.getState().signOut();
      // RequireAuth sees "anonymous" and redirects, keeping the current page as `from`.
    }
  }
  return res;
}

type Options = { method?: "GET" | "POST" | "PUT" | "DELETE"; body?: unknown; signal?: AbortSignal };

/** JSON wrapper over authedFetch that normalises errors into ApiError. */
export async function api<T>(path: string, { method = "GET", body, signal }: Options = {}): Promise<T> {
  let res: Response;
  try {
    res = await authedFetch(path, {
      method,
      signal,
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (e) {
    if ((e as Error).name === "AbortError") throw e;
    throw new ApiError(0, "network", NETWORK_ERROR);
  }

  if (!res.ok) {
    let parsed: Partial<ApiErrorBody> | undefined;
    try {
      parsed = await res.json();
    } catch {
      /* body was not JSON */
    }
    throw new ApiError(
      res.status,
      parsed?.error?.code ?? "unknown",
      parsed?.error?.message ??
        (res.status === 404
          ? `${method} ${path} isn't available on the server yet.`
          : `The server returned ${res.status}. Try again in a moment.`),
    );
  }

  return (res.status === 204 ? undefined : await res.json()) as T;
}
