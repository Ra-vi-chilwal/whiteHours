import clsx from "clsx";

/** Paper-sunk block. Size it to match the real content it stands in for. */
export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden="true" className={clsx("rounded bg-sunk motion-safe:animate-pulse", className)} />;
}
