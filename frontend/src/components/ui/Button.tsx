import { forwardRef, type ButtonHTMLAttributes } from "react";
import clsx from "clsx";

type Variant = "primary" | "secondary" | "ghost";
type Size = "sm" | "md";

/** Light, embossed faces that press in on click. Styles live in globals.css (.skeu-btn*). */
const variants: Record<Variant, string> = {
  primary: "skeu-btn skeu-btn-primary",
  secondary: "skeu-btn",
  ghost: "skeu-btn-ghost",
};

const sizes: Record<Size, string> = {
  sm: "h-9 px-3.5 text-meta gap-1.5",
  md: "h-11 px-5 text-small gap-2 tracking-[0.01em]",
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  /** Text shown while loading, e.g. "Signing in…". The button is disabled meanwhile. */
  loadingText?: string;
  loading?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "secondary", size = "md", loading = false, loadingText, className, type = "button", disabled, children, ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={clsx(
        "inline-flex select-none items-center justify-center rounded font-medium disabled:cursor-not-allowed",
        variants[variant],
        sizes[size],
        className,
      )}
      {...rest}
    >
      {loading && loadingText ? loadingText : children}
    </button>
  );
});
