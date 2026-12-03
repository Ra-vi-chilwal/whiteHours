import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { X } from "lucide-react";
import { IconButton } from "./IconButton";

type ToastFn = (message: string) => void;
const ToastContext = createContext<ToastFn>(() => {});

/** Bottom-left, plain text, auto-dismiss after 4s. One at a time. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState<string | null>(null);
  const timer = useRef<number>();

  const show = useCallback<ToastFn>((next) => {
    window.clearTimeout(timer.current);
    setMessage(next);
    timer.current = window.setTimeout(() => setMessage(null), 4000);
  }, []);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  return (
    <ToastContext.Provider value={show}>
      {children}
      <div role="status" aria-live="polite" className="pointer-events-none fixed bottom-4 left-4 right-4 z-50 sm:right-auto">
        {message && (
          <div className="pointer-events-auto flex max-w-sm items-start gap-3 rounded border border-ink bg-ink py-2.5 pl-4 pr-1.5 text-meta text-paper shadow-popover">
            <p className="py-1">{message}</p>
            <IconButton aria-label="Dismiss" onClick={() => setMessage(null)} className="text-paper hover:bg-transparent hover:underline">
              <X aria-hidden="true" strokeWidth={1.5} className="h-4 w-4" />
            </IconButton>
          </div>
        )}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);
