import { useSearchParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import { USE_MOCKS } from "../../lib/api";

const STATES = ["live", "loading", "empty", "error"] as const;

/** Mock mode only: flips every screen between its four data states via ?state=. */
export function PreviewSwitcher() {
  const [params, setParams] = useSearchParams();
  const queryClient = useQueryClient();
  if (!USE_MOCKS) return null;

  const current = params.get("state") ?? "live";

  const choose = (s: (typeof STATES)[number]) => {
    const next = new URLSearchParams(params);
    if (s === "live") next.delete("state");
    else next.set("state", s);
    setParams(next, { replace: true });
    // Handlers read the URL, so refetch after it has changed.
    queueMicrotask(() => queryClient.resetQueries());
  };

  return (
    <div role="group" aria-label="Preview data state (mock mode)" className="fixed bottom-4 right-4 z-40 flex items-center gap-1 skeu-raised rounded p-1 print:hidden">
      <span className="px-2 font-mono text-[11px] text-ink-faint-text">state</span>
      {STATES.map((s) => (
        <button
          key={s}
          type="button"
          aria-pressed={current === s}
          onClick={() => choose(s)}
          className={clsx("h-7 rounded px-2 font-mono text-[11px]", current === s ? "text-ink shadow-pressed" : "text-ink-soft hover:text-ink")}
        >
          {s}
        </button>
      ))}
    </div>
  );
}
