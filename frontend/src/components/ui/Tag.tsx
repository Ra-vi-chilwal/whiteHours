import type { ButtonHTMLAttributes, ReactNode } from "react";
import clsx from "clsx";

const base = "inline-flex h-7 select-none items-center gap-1.5 rounded-full border px-3 text-meta transition-[color,background,box-shadow,transform] duration-150";

/** Static label. `mono` for company names and technical terms. */
export function Tag({ children, mono, className }: { children: ReactNode; mono?: boolean; className?: string }) {
  return (
    <span className={clsx(base, "skeu-raised text-ink-soft [box-shadow:inset_0_1px_0_var(--bevel-hi)]", mono && "font-mono text-[12px]", className)}>
      {children}
    </span>
  );
}

/** Selectable chip. Uses aria-pressed so it reads as a toggle. */
export function Chip({
  selected,
  mono,
  className,
  type = "button",
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { selected: boolean; mono?: boolean }) {
  return (
    <button
      type={type}
      aria-pressed={selected}
      className={clsx(
        base,
        mono && "font-mono text-[12px]",
        selected
          ? "translate-y-px border-accent/50 bg-accent-soft text-accent-strong shadow-pressed"
          : "skeu-raised text-ink-soft hover:-translate-y-px hover:text-ink active:translate-y-px active:shadow-pressed",
        className,
      )}
      {...rest}
    />
  );
}
