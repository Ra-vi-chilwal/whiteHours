import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import clsx from "clsx";

/** Shared body for empty and error states: one icon, one sentence, one next step. */
export function Notice({
  icon: Icon,
  title,
  children,
  action,
  role,
  className,
}: {
  icon: LucideIcon;
  title: string;
  children: ReactNode;
  action?: ReactNode;
  role?: "alert" | "status";
  className?: string;
}) {
  return (
    <div role={role} className={clsx("border-t border-rule py-10", className)}>
      <Icon aria-hidden="true" strokeWidth={1.5} className="mb-4 h-5 w-5 text-ink-soft" />
      <h3 className="text-h3">{title}</h3>
      <div className="mt-2 max-w-[52ch] text-small text-ink-soft">{children}</div>
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}
