import type { Article } from "../../lib/types";
import { ExternalLink } from "../ui/TextLink";

/** Article rows: company in mono, title, and why it's recommended. */
export function ReadingList({ items }: { items: Article[] }) {
  return (
    <ol className="divide-y divide-rule border-y border-rule">
      {items.map((a) => (
        <li key={a.url} className="py-4">
          <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-ink-soft">{a.company}</p>
          <p className="mt-1 font-serif text-[18px] leading-snug">
            <ExternalLink href={a.url} className="no-underline hover:underline">
              {a.title}
            </ExternalLink>
          </p>
          {a.reason && <p className="mt-1.5 text-meta text-ink-soft">{a.reason}</p>}
        </li>
      ))}
    </ol>
  );
}
