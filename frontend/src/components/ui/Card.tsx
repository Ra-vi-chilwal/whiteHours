import type { HTMLAttributes } from "react";
import clsx from "clsx";

/** A sheet of paper resting on the desk: soft bevel on top, layered shadow underneath. */
export function Card({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div className={clsx("skeu-card rounded-card", className)} {...rest} />;
}
