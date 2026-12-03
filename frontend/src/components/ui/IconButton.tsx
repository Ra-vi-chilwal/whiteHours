import type { ButtonHTMLAttributes, ReactNode } from "react";
import clsx from "clsx";

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** Required: icon-only buttons have no visible text. */
  "aria-label": string;
  children: ReactNode;
}

export function IconButton({ className, type = "button", ...rest }: IconButtonProps) {
  return (
    <button
      type={type}
      className={clsx(
        "skeu-btn-ghost inline-flex h-8 w-8 shrink-0 items-center justify-center rounded",
        className,
      )}
      {...rest}
    />
  );
}
