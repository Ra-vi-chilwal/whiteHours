import { useEffect, type ReactNode } from "react";
import { restoreSession } from "./session";
import { useAuth } from "./useAuth";

let started = false;

/** Holds the app until we know whether the refresh cookie still gives us a session. */
export function AuthGate({ children }: { children: ReactNode }) {
  const status = useAuth((s) => s.status);

  useEffect(() => {
    // Module flag, not a ref: StrictMode mounts twice and a second refresh would reuse the rotated token.
    if (started) return;
    started = true;
    void restoreSession();
  }, []);

  if (status === "checking") {
    return (
      <div role="status" aria-live="polite" className="flex min-h-screen items-center justify-center">
        <span className="font-mono text-meta text-ink-faint-text">Checking your session…</span>
      </div>
    );
  }
  return <>{children}</>;
}
