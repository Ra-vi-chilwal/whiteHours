import { useRef, useState, type FormEvent } from "react";
import { AlertTriangle, Check, Copy, RotateCcw, ThumbsDown, ThumbsUp } from "lucide-react";
import clsx from "clsx";
import { SourcePanel, withCitations } from "../../components/citations/Citations";
import { PageHeader } from "../../components/layout/PageHeader";
import { Button } from "../../components/ui/Button";
import { controlClass } from "../../components/ui/Field";
import { IconButton } from "../../components/ui/IconButton";
import { Kbd } from "../../components/ui/Kbd";
import { Notice } from "../../components/ui/Notice";
import { Skeleton } from "../../components/ui/Skeleton";
import { Chip } from "../../components/ui/Tag";
import { useToast } from "../../components/ui/Toast";
import { api, ApiError } from "../../lib/api";
import { streamJsonLines } from "../../lib/sse";
import type { AskEvent, Source } from "../../lib/types";
import { corpus } from "../../config/site";

const COMPANIES = ["All", "Uber", "Netflix", "Stripe", "Discord"] as const;
type Company = (typeof COMPANIES)[number];

const EXAMPLES = [
  "How does Discord store trillions of messages?",
  "How does Stripe rate limit its API?",
  "How does Uber find drivers near a rider?",
];

type Status = "idle" | "waiting" | "streaming" | "done" | "refused" | "error";
type Past = { question: string; answer: string; sources: Source[] };

export function AskPage() {
  const [question, setQuestion] = useState("");
  const [company, setCompany] = useState<Company>("All");
  const [status, setStatus] = useState<Status>("idle");
  const [asked, setAsked] = useState("");
  const [text, setText] = useState("");
  const [sources, setSources] = useState<Source[]>([]);
  const [traceId, setTraceId] = useState("");
  const [error, setError] = useState("");
  const [past, setPast] = useState<Past[]>([]);
  const [openSource, setOpenSource] = useState<Source | null>(null);
  const abort = useRef<AbortController>();
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const busy = status === "waiting" || status === "streaming";

  const ask = async (q: string) => {
    const trimmed = q.trim();
    if (!trimmed || busy) return;
    if (status === "done") setPast((p) => [{ question: asked, answer: text, sources }, ...p]);

    abort.current?.abort();
    const controller = new AbortController();
    abort.current = controller;
    setAsked(trimmed);
    setText("");
    setSources([]);
    setError("");
    setStatus("waiting");

    try {
      await streamJsonLines<AskEvent>(
        "/ask",
        { question: trimmed, company: company === "All" ? undefined : company },
        (event) => {
          if (event.type === "token") {
            setStatus("streaming");
            setText((t) => t + event.text);
          } else {
            setTraceId(event.trace_id);
            setSources(event.sources);
            setStatus(event.refused ? "refused" : "done");
          }
        },
        controller.signal,
      );
    } catch (e) {
      if ((e as Error).name === "AbortError") return;
      setError(e instanceof ApiError ? e.message : "Something unexpected happened.");
      setStatus("error");
    }
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    ask(question);
  };

  const openN = (list: Source[]) => (n: number) => setOpenSource(list.find((s) => s.n === n) ?? null);

  return (
    <div className="max-w-reading">
      <PageHeader label="Ask" title="Ask how a real system was built">
        Answers come only from the <span className="font-mono text-meta">{corpus.articles}</span> engineering articles in the
        index, with a citation for every claim.
      </PageHeader>

      <form onSubmit={onSubmit} aria-label="Ask a question">
        <label htmlFor="ask-input" className="sr-only">
          Your question
        </label>
        <textarea
          id="ask-input"
          ref={textareaRef}
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
              e.preventDefault();
              ask(question);
            }
          }}
          rows={3}
          placeholder="Ask how a real system was built — e.g. How does Discord store trillions of messages?"
          className={clsx(controlClass, "border-rule py-3 text-body leading-relaxed")}
        />
        <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
          <div role="group" aria-label="Filter by company" className="flex flex-wrap gap-2">
            {COMPANIES.map((c) => (
              <Chip key={c} mono selected={company === c} onClick={() => setCompany(c)}>
                {c}
              </Chip>
            ))}
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden text-meta text-ink-faint-text sm:inline" aria-hidden="true">
              <Kbd>Ctrl</Kbd> + <Kbd>Enter</Kbd>
            </span>
            <Button type="submit" variant="primary" disabled={!question.trim()} loading={busy} loadingText="Searching…">
              Ask
            </Button>
          </div>
        </div>
      </form>

      <section aria-label="Answer" aria-live="polite" aria-busy={busy} className="mt-12">
        {status === "idle" && (
          <div className="border-t border-rule pt-8">
            <p className="label-mono">Try one of these</p>
            <ul className="mt-3 grid gap-1">
              {EXAMPLES.map((ex) => (
                <li key={ex}>
                  <button
                    type="button"
                    onClick={() => {
                      setQuestion(ex);
                      ask(ex);
                    }}
                    className="rounded py-1 text-left font-serif text-[18px] text-ink-soft hover:text-ink"
                  >
                    {ex}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        {status !== "idle" && (
          <article className="border-t border-rule pt-8">
            <h2 className="font-serif text-h3">{asked}</h2>

            {status === "waiting" && (
              <div className="mt-5 grid gap-2.5" aria-label="Searching the articles">
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-11/12" />
                <Skeleton className="h-4 w-4/5" />
                <p className="mt-2 font-mono text-[11px] text-ink-faint-text">Searching {corpus.articles} articles…</p>
              </div>
            )}

            {(status === "streaming" || status === "done") && (
              <p className="mt-5 text-body leading-[1.7]">
                {withCitations(text, openN(sources))}
                {status === "streaming" && <span aria-hidden="true" className="caret" />}
              </p>
            )}

            {status === "done" && (
              <AnswerFooter traceId={traceId} text={text} sources={sources} onOpen={openN(sources)} />
            )}

            {status === "refused" && (
              <p className="skeu-well mt-5 rounded border border-rule px-4 py-3 text-small text-ink-soft">
                I couldn't find this in the articles I have. Try asking about a specific company or system.
              </p>
            )}

            {status === "error" && (
              <Notice
                role="alert"
                icon={AlertTriangle}
                title="The answer didn't come through"
                className="mt-6"
                action={
                  <Button onClick={() => ask(asked)}>
                    <RotateCcw aria-hidden="true" strokeWidth={1.5} className="h-4 w-4" />
                    Retry
                  </Button>
                }
              >
                {error}
              </Notice>
            )}
          </article>
        )}
      </section>

      {past.length > 0 && (
        <section aria-labelledby="past-heading" className="mt-16">
          <h2 id="past-heading" className="label-mono">
            Earlier in this session
          </h2>
          <ul className="mt-3 divide-y divide-rule border-y border-rule">
            {past.map((p, i) => (
              <li key={i}>
                <details className="group py-3">
                  <summary className="cursor-pointer list-none rounded font-serif text-[17px] text-ink-soft hover:text-ink group-open:text-ink">
                    <span aria-hidden="true" className="mr-2 inline-block font-mono text-meta transition-transform duration-150 group-open:rotate-90">›</span>
                    {p.question}
                  </summary>
                  <p className="mt-3 pl-5 text-small leading-relaxed">{withCitations(p.answer, openN(p.sources))}</p>
                </details>
              </li>
            ))}
          </ul>
        </section>
      )}

      {status === "idle" && past.length === 0 && (
        <p className="mt-16 max-w-[44ch] border-l border-rule pl-4 text-meta text-ink-faint-text">
          Tip: name a company. “How does Netflix cache the home page?” finds better excerpts than “how does caching work?”
        </p>
      )}

      <SourcePanel source={openSource} onClose={() => setOpenSource(null)} />
    </div>
  );
}

function AnswerFooter({ traceId, text, sources, onOpen }: { traceId: string; text: string; sources: Source[]; onOpen: (n: number) => void }) {
  const toast = useToast();
  const [vote, setVote] = useState<1 | -1 | null>(null);
  const [copied, setCopied] = useState(false);

  const send = (value: 1 | -1) => {
    setVote(value);
    api("/feedback", { method: "POST", body: { trace_id: traceId, value } }).catch(() => toast("Couldn't save your feedback. It's not lost; try again."));
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      toast("Your browser blocked the clipboard. Select the text and copy it instead.");
    }
  };

  return (
    <>
      <ol className="mt-6 grid gap-1.5">
        {sources.map((s) => (
          <li key={s.n} className="flex gap-3 text-meta">
            <button type="button" onClick={() => onOpen(s.n)} className="rounded font-mono text-ink-soft hover:text-accent">
              [{s.n}]
            </button>
            <span>
              <span className="font-mono text-[12px] text-ink-soft">{s.company}</span> — {s.title}
            </span>
          </li>
        ))}
      </ol>
      <div className="mt-6 flex flex-wrap items-center gap-1 border-t border-rule pt-3">
        <IconButton aria-label="Helpful" aria-pressed={vote === 1} onClick={() => send(1)} className={clsx(vote === 1 && "!text-accent shadow-pressed")}>
          <ThumbsUp aria-hidden="true" strokeWidth={1.5} className="h-4 w-4" />
        </IconButton>
        <IconButton aria-label="Not helpful" aria-pressed={vote === -1} onClick={() => send(-1)} className={clsx(vote === -1 && "!text-ink shadow-pressed")}>
          <ThumbsDown aria-hidden="true" strokeWidth={1.5} className="h-4 w-4" />
        </IconButton>
        <Button variant="ghost" size="sm" onClick={copy}>
          {copied ? <Check aria-hidden="true" strokeWidth={1.5} className="h-4 w-4" /> : <Copy aria-hidden="true" strokeWidth={1.5} className="h-4 w-4" />}
          {copied ? "Copied" : "Copy"}
        </Button>
        <span className="ml-auto font-mono text-[11px] text-ink-faint-text">trace: {traceId.slice(0, 4)}…</span>
      </div>
      {vote && <p className="mt-2 text-meta text-ink-faint-text">Thanks. This goes into the next eval run.</p>}
    </>
  );
}

