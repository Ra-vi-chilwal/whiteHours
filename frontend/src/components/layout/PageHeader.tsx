import type { ReactNode } from "react";

export function PageHeader({ label, title, children, aside }: { label?: string; title: string; children?: ReactNode; aside?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-6 pb-10">
      <div className="max-w-reading">
        {label && <p className="label-mono mb-4">{label}</p>}
        <h1 className="text-h2 sm:text-h1">{title}</h1>
        {children && <div className="mt-3 text-small text-ink-soft">{children}</div>}
      </div>
      {aside}
    </div>
  );
}
