import { Link, type LinkProps } from "react-router-dom";
import clsx from "clsx";

const cls = "rounded text-ink underline decoration-rule decoration-1 underline-offset-4 hover:decoration-ink";

export function TextLink({ className, ...rest }: LinkProps) {
  return <Link className={clsx(cls, className)} {...rest} />;
}

export function ExternalLink({ href, children, className }: { href: string; children: React.ReactNode; className?: string }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className={clsx(cls, className)}>
      {children}
      <span aria-hidden="true"> ↗</span>
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}
