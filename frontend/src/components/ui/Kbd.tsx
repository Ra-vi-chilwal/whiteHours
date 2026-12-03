import type { ReactNode } from "react";
import clsx from "clsx";

export function Kbd({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <kbd
      className={clsx(
        "skeu-raised inline-flex min-w-[22px] items-center justify-center rounded-[5px] border-b-[3px] px-1.5 font-mono text-[11px] leading-[18px] text-ink-soft",
        className,
      )}
    >
      {children}
    </kbd>
  );
}
