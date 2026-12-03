import { useEffect, useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import { Settings } from "lucide-react";
import { api, LIVE_ROUTES, USE_MOCKS } from "../../lib/api";
import { TextLink } from "../ui/TextLink";
import { PreviewSwitcher } from "./PreviewSwitcher";
import type { User } from "../../lib/types";
import { useAuth } from "../../features/auth/useAuth";
import { logout } from "../../features/auth/session";
import { Button } from "../ui/Button";
import { Skeleton } from "../ui/Skeleton";

const NAV = [
  { label: "Dashboard", to: "/", end: true },
  { label: "Ask", to: "/ask" },
  { label: "Interview", to: "/interview/new" },
  { label: "History", to: "/history" },
];

function UserSlot() {
  const setUser = useAuth((s) => s.setUser);
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [signingOut, setSigningOut] = useState(false);
  const me = useQuery({ queryKey: ["me"], queryFn: () => api<User>("/auth/me") });

  useEffect(() => {
    if (me.data) setUser(me.data);
  }, [me.data, setUser]);

  return (
    <div className="flex shrink-0 items-center gap-1 sm:gap-3">
      {me.isPending ? (
        <Skeleton className="h-4 w-20" />
      ) : (
        me.data && <span className="hidden text-meta text-ink-soft xl:inline">{me.data.name}</span>
      )}
      <NavLink
        to="/settings"
        aria-label="Settings"
        className={({ isActive }) =>
          clsx("skeu-btn-ghost inline-flex h-8 w-8 items-center justify-center rounded", isActive ? "text-ink" : "text-ink-soft hover:text-ink")
        }
      >
        <Settings aria-hidden="true" strokeWidth={1.5} className="h-4 w-4" />
      </NavLink>
      <Button
        variant="ghost"
        size="sm"
        loading={signingOut}
        loadingText="Signing out…"
        onClick={async () => {
          setSigningOut(true);
          await logout();
          qc.clear(); // the next user mustn't see this user's cached data
          navigate("/login", { replace: true });
        }}
      >
        Sign out
      </Button>
    </div>
  );
}

export function AppShell() {
  return (
    <div className="min-h-screen">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-3 focus:z-50 focus:rounded focus:bg-raised focus:px-3 focus:py-2 focus:text-meta"
      >
        Skip to content
      </a>
      <header className="sticky top-0 z-30 border-b border-rule bg-raised/80 shadow-[inset_0_1px_0_var(--bevel-hi),0_6px_16px_-12px_rgb(60_45_20/0.35)] backdrop-blur">
        <div className="mx-auto flex h-14 max-w-[1200px] items-center gap-4 px-4 sm:gap-8 sm:px-8">
          <NavLink to="/" className="shrink-0 rounded font-serif text-[19px] font-semibold tracking-tight">
            <span className="sm:hidden">WH</span>
            <span className="hidden sm:inline">Whiteboard Hour</span>
          </NavLink>
          <nav aria-label="Primary" className="min-w-0 flex-1 overflow-x-auto">
            <ul className="flex">
              {NAV.map((item) => (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    end={item.end}
                    className={({ isActive }) =>
                      clsx(
                        "inline-flex h-14 items-center px-2.5 text-meta sm:px-3",
                        isActive ? "text-ink shadow-active-tab" : "text-ink-soft hover:text-ink",
                      )
                    }
                  >
                    {item.label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
          <UserSlot />
        </div>
      </header>
      <main id="main" className="mx-auto max-w-[1200px] px-4 py-12 sm:px-8 lg:py-16">
        <Outlet />
      </main>
      <footer className="border-t border-rule bg-sunk/40 shadow-[inset_0_1px_0_var(--bevel-hi)] print:hidden">
        <div className="mx-auto flex max-w-[1200px] flex-wrap gap-x-6 gap-y-2 px-4 py-6 text-meta text-ink-faint-text sm:px-8">
          <span className="font-mono">Whiteboard Hour</span>
          <TextLink to="/evals" className="text-ink-soft">Eval results</TextLink>
          <TextLink to="/styleguide" className="text-ink-soft">Styleguide</TextLink>
          {USE_MOCKS && (
            <span className="font-mono">
              mock API on{LIVE_ROUTES.length > 0 && ` · live: ${LIVE_ROUTES.join(", ")}`}
            </span>
          )}
        </div>
      </footer>
      <PreviewSwitcher />
    </div>
  );
}
