import { Fragment, type ReactNode } from "react";
import type { Source } from "../../lib/types";
import { formatDate } from "../../lib/format";
import { Dialog } from "../ui/Dialog";
import { ExternalLink } from "../ui/TextLink";

export function CitationChip({ n, onOpen }: { n: number; onOpen: (n: number) => void }) {
  return (
    <button
      type="button"
      onClick={() => onOpen(n)}
      aria-label={`Source ${n}`}
      className="mx-0.5 rounded px-0.5 align-baseline font-mono text-[0.8em] text-ink-soft transition-colors duration-150 hover:text-accent"
    >
      [{n}]
    </button>
  );
}

/** Turns "text [1] more [2]" into text with clickable chips. */
export function withCitations(text: string, onOpen: (n: number) => void): ReactNode {
  return text.split(/(\[\d+\])/g).map((part, i) => {
    const m = part.match(/^\[(\d+)\]$/);
    return m ? <CitationChip key={i} n={Number(m[1])} onOpen={onOpen} /> : <Fragment key={i}>{part}</Fragment>;
  });
}

export function SourcePanel({ source, onClose }: { source: Source | null; onClose: () => void }) {
  return (
    <Dialog open={!!source} onClose={onClose} placement="right" label={source ? `Source ${source.n} · ${source.company}` : undefined} title={source?.title ?? ""}>
      {source && (
        <div className="grid gap-6">
          {source.published && <p className="font-mono text-meta text-ink-faint-text">Published {formatDate(source.published)}</p>}
          <figure>
            <figcaption className="label-mono mb-2">Excerpt used</figcaption>
            <blockquote className="border-l-2 border-ink pl-4 text-small">
              <mark className="bg-sunk px-0.5 text-ink">{source.excerpt}</mark>
            </blockquote>
          </figure>
          <ExternalLink href={source.url} className="text-small">
            Open original
          </ExternalLink>
        </div>
      )}
    </Dialog>
  );
}
