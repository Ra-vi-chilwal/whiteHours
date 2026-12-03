import { useEffect, useId, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import clsx from "clsx";
import { IconButton } from "./IconButton";

type Placement = "center" | "right" | "bottom";

const placements: Record<Placement, string> = {
  center: "m-auto w-[min(480px,calc(100%-32px))] rounded-card border",
  right: "my-0 ml-auto mr-0 h-full max-h-none w-[min(440px,100%)] border-l",
  bottom: "mx-0 mb-0 mt-auto w-full max-w-none rounded-t-card border-t",
};

/**
 * Native <dialog>: focus trap, Esc to close and focus return come from the browser.
 * Clicking the backdrop closes it too.
 */
export function Dialog({
  open,
  onClose,
  title,
  label,
  placement = "center",
  children,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  /** Small mono label above the title. */
  label?: string;
  placement?: Placement;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      className={clsx(
        "border-rule bg-raised p-0 text-ink shadow-popover [&::backdrop]:bg-[rgb(27_26_23/0.35)]",
        placements[placement],
      )}
    >
      {open && (
        <div className="flex h-full flex-col">
          <div className="flex items-start justify-between gap-4 border-b border-rule px-6 py-4">
            <div>
              {label && <p className="label-mono mb-1">{label}</p>}
              <h2 id={titleId} className="text-h3">
                {title}
              </h2>
            </div>
            <IconButton aria-label="Close" onClick={onClose} className="-mr-2">
              <X aria-hidden="true" strokeWidth={1.5} className="h-4 w-4" />
            </IconButton>
          </div>
          <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
          {footer && <div className="flex flex-wrap justify-end gap-3 border-t border-rule px-6 py-4">{footer}</div>}
        </div>
      )}
    </dialog>
  );
}
