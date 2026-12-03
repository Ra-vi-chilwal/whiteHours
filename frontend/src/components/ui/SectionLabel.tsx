import clsx from "clsx";

/** Journal-style section marker, e.g. "01 — Level". */
export function SectionLabel({
  index,
  children,
  className,
  as: Tag = "p",
  id,
}: {
  index: number;
  children: string;
  className?: string;
  as?: "p" | "h2" | "h3" | "legend";
  id?: string;
}) {
  return (
    <Tag id={id} className={clsx("label-mono", className)}>
      <span className="text-ink">{String(index).padStart(2, "0")}</span>
      <span aria-hidden="true"> — </span>
      <span className="sr-only">. </span>
      {children}
    </Tag>
  );
}
