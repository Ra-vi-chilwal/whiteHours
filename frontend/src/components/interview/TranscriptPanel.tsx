import { useEffect, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import clsx from "clsx";
import type { TranscriptLine } from "../../lib/types";

export function TranscriptBubble({ line, speaking }: { line: TranscriptLine; speaking?: boolean }) {
  return (
    <li className="grid grid-cols-[52px_1fr] gap-x-4 py-2.5 sm:grid-cols-[52px_48px_1fr]">
      <span className={clsx("font-mono text-meta", line.speaker === "agent" ? "text-ink" : "text-ink-soft")}>{line.speaker === "agent" ? "Agent" : "You"}</span>
      <span className="font-mono text-meta text-ink-faint-text sm:order-none">{line.at}</span>
      <p
        className={clsx(
          "col-span-2 text-small sm:col-span-1",
          line.final ? "text-ink" : "text-ink-faint-text",
          speaking && "underline decoration-ink-faint decoration-1 underline-offset-4 motion-safe:animate-pulse",
        )}
      >
        {line.text}
        {speaking && <span className="sr-only"> (speaking)</span>}
      </p>
    </li>
  );
}

/** Same in both modes. Auto-scrolls; interim speech shows faint until final. */
export function TranscriptPanel({
  lines,
  interim,
  agentSpeaking,
  collapsible = true,
}: {
  lines: TranscriptLine[];
  interim?: string;
  agentSpeaking?: boolean;
  collapsible?: boolean;
}) {
  const [open, setOpen] = useState(true);
  const list = useRef<HTMLOListElement>(null);

  useEffect(() => {
    const el = list.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [lines.length, interim, open]);

  const lastAgent = lines.map((l) => l.speaker).lastIndexOf("agent");

  return (
    <section aria-labelledby="transcript-heading" className="skeu-well rounded-card border border-rule">
      <div className="flex items-center justify-between px-5 py-3">
        <h2 id="transcript-heading" className="label-mono">
          Transcript <span className="text-ink-faint-text">· {lines.length} lines</span>
        </h2>
        {collapsible && (
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            aria-controls="transcript-list"
            className="inline-flex items-center gap-1 rounded text-meta text-ink-soft hover:text-ink"
          >
            {open ? "Hide" : "Show"}
            <ChevronDown aria-hidden="true" strokeWidth={1.5} className={clsx("h-4 w-4 transition-transform duration-150", open && "rotate-180")} />
          </button>
        )}
      </div>
      <ol
        id="transcript-list"
        ref={list}
        hidden={!open}
        aria-live="polite"
        tabIndex={0}
        aria-label="Interview transcript"
        className="max-h-[280px] divide-y divide-rule overflow-y-auto border-t border-rule px-5"
      >
        {lines.length === 0 && <li className="py-4 text-meta text-ink-soft">The transcript starts with the first question.</li>}
        {lines.map((l, i) => (
          <TranscriptBubble key={i} line={l} speaking={agentSpeaking && i === lastAgent} />
        ))}
        {interim && <TranscriptBubble line={{ speaker: "user", text: interim, at: "now", final: false }} />}
      </ol>
    </section>
  );
}
