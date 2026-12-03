import { useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Download, FileQuestion, Link2 } from "lucide-react";
import { useState } from "react";
import { CoveredMissed, ScoreLine } from "../../components/interview/ScoreCard";
import { ReadingList } from "../../components/report/ReadingList";
import { SourcePanel, CitationChip } from "../../components/citations/Citations";
import { Button } from "../../components/ui/Button";
import { Notice } from "../../components/ui/Notice";
import { QueryError } from "../../components/ui/QueryError";
import { scoreTone } from "../../components/ui/ScoreBar";
import { SectionLabel } from "../../components/ui/SectionLabel";
import { Skeleton } from "../../components/ui/Skeleton";
import { TextLink } from "../../components/ui/TextLink";
import { api } from "../../lib/api";
import { formatDate, formatDuration } from "../../lib/format";
import type { ReportData, ReportTurn, Source } from "../../lib/types";

const toneText = { weak: "text-weak", ok: "text-ok", good: "text-good" } as const;

export function ReportPage() {
  const { id = "" } = useParams();
  const q = useQuery({ queryKey: ["report", id], queryFn: () => api<ReportData>(`/interview/${id}/report`) });

  if (q.isPending) return <ReportSkeleton />;
  if (q.isError) return <QueryError title="Couldn't load your report" error={q.error} onRetry={() => q.refetch()} retrying={q.isRefetching} />;
  return <Report report={q.data} />;
}

function Report({ report }: { report: ReportData }) {
  const [source, setSource] = useState<Source | null>(null);
  const weakTopics = [...new Set(report.turns.filter((t) => t.score.missing.length >= 2).map((t) => t.question.topic))];

  return (
    <article className="max-w-[920px]">
      <header className="grid gap-8 border-b border-ink pb-10 sm:grid-cols-[1fr_auto] sm:items-end">
        <div>
          <p className="label-mono">
            Interview report · {formatDate(report.date)} · {report.mode === "voice" ? "Voice" : "Text"}
          </p>
          <h1 className="mt-4 text-h2 sm:text-h1">{report.topics.join(", ")}</h1>
          <p className="mt-3 font-mono text-meta text-ink-soft">
            {report.turns.length} questions · {formatDuration(report.duration_sec)}
          </p>
        </div>
        {report.turns.length > 0 && (
          <p className="font-mono text-[48px] leading-none tabular-nums sm:text-right">
            <span className={toneText[scoreTone(report.overall)]}>{report.overall.toFixed(1)}</span>
            <span className="text-h3 text-ink-faint-text"> / 5</span>
            <span className="mt-2 block font-sans text-meta text-ink-soft">overall</span>
          </p>
        )}
      </header>

      {report.turns.length === 0 ? (
        <Notice
          icon={FileQuestion}
          title="Nothing to review yet"
          className="mt-10 max-w-reading"
          action={<TextLink to="/interview/new">Start another interview</TextLink>}
        >
          This interview ended before any answers were scored, so there's no report to write.
        </Notice>
      ) : (
        <>
          <section aria-labelledby="summary" className="mt-10 max-w-reading">
            <SectionLabel index={1} as="h2" id="summary">
              Summary
            </SectionLabel>
            <p className="mt-4 font-serif text-[20px] leading-[1.55]">{report.summary}</p>
          </section>

          <section aria-labelledby="review" className="mt-14">
            <SectionLabel index={2} as="h2" id="review">
              Question by question
            </SectionLabel>
            <ol className="mt-4">
              {report.turns.map((t, i) => (
                <TurnReview key={i} turn={t} n={i + 1} onOpenSource={setSource} />
              ))}
            </ol>
          </section>

          <section aria-labelledby="reading" className="mt-14 max-w-reading">
            <SectionLabel index={3} as="h2" id="reading">
              Read next
            </SectionLabel>
            <div className="mt-4">
              <ReadingList items={report.reading} />
            </div>
          </section>

          <div className="mt-12 flex flex-wrap gap-3 border-t border-rule pt-6 print:hidden">
            <TextLink
              to={`/interview/new${weakTopics[0] ? `?topic=${encodeURIComponent(weakTopics[0])}` : ""}`}
              className="skeu-btn skeu-btn-primary inline-flex h-11 items-center gap-2 rounded px-5 text-small no-underline"
            >
              Practise weak topics
            </TextLink>
            <Button onClick={() => window.print()}>
              <Download aria-hidden="true" strokeWidth={1.5} className="h-4 w-4" />
              Download as PDF
            </Button>
            <Button disabled title="Coming later">
              <Link2 aria-hidden="true" strokeWidth={1.5} className="h-4 w-4" />
              Share link
            </Button>
          </div>
          <p className="mt-3 text-meta text-ink-faint-text print:hidden">Share links come later. PDF uses your browser's print dialog.</p>
        </>
      )}

      <SourcePanel source={source} onClose={() => setSource(null)} />
    </article>
  );
}

function TurnReview({ turn, n, onOpenSource }: { turn: ReportTurn; n: number; onOpenSource: (s: Source) => void }) {
  return (
    <li className="grid gap-6 border-t border-rule py-10 lg:grid-cols-12 lg:gap-10 print:break-inside-avoid">
      <div className="lg:col-span-3">
        <p className="font-mono text-meta text-ink">Q{n}</p>
        <p className="mt-1 text-meta text-ink-soft">
          {turn.question.topic} · <span className="font-mono text-[12px]">{turn.question.company}</span>
        </p>
      </div>
      <div className="grid gap-6 lg:col-span-9">
        <h3 className="text-h3">{turn.question.text}</h3>
        <ScoreLine score={turn.score} />
        <details className="skeu-card group rounded print:border-0" open={false}>
          <summary className="cursor-pointer list-none rounded px-4 py-3 text-meta text-ink-soft hover:text-ink">
            <span aria-hidden="true" className="mr-2 inline-block font-mono transition-transform duration-150 group-open:rotate-90">›</span>
            Your answer
          </summary>
          <p className="whitespace-pre-line border-t border-rule px-4 py-4 text-small leading-relaxed">{turn.answer}</p>
        </details>
        <CoveredMissed score={turn.score} />
        {turn.followup && (
          <div className="border-l-2 border-rule pl-5">
            <p className="label-mono">Follow-up</p>
            <p className="mt-2 font-serif text-[18px]">{turn.followup.question}</p>
            <p className="mt-3 text-small text-ink-soft">
              <span className="font-mono text-meta text-ink">You · </span>
              {turn.followup.answer}
            </p>
            {turn.followup.score && turn.followup.score.missing.length > 0 && (
              <p className="mt-2 text-meta text-weak">Missed: {turn.followup.score.missing.join("; ").toLowerCase()}</p>
            )}
          </div>
        )}
        <p className="text-meta text-ink-faint-text">
          Scored against
          {turn.score.evidence.map((s) => (
            <span key={s.n}>
              <CitationChip n={s.n} onOpen={() => onOpenSource(s)} />
              {s.company} — “{s.title}”
            </span>
          ))}
        </p>
      </div>
    </li>
  );
}

function ReportSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading the report" className="max-w-[920px]">
      <div className="flex items-end justify-between border-b border-rule pb-10">
        <div>
          <Skeleton className="h-3 w-64" />
          <Skeleton className="mt-5 h-10 w-80" />
          <Skeleton className="mt-4 h-3 w-40" />
        </div>
        <Skeleton className="h-12 w-28" />
      </div>
      <Skeleton className="mt-10 h-3 w-24" />
      <Skeleton className="mt-4 h-5 w-full max-w-reading" />
      <Skeleton className="mt-2 h-5 w-5/6 max-w-reading" />
      <Skeleton className="mt-2 h-5 w-2/3 max-w-reading" />
      {Array.from({ length: 2 }, (_, i) => (
        <div key={i} className="mt-10 border-t border-rule pt-10">
          <Skeleton className="h-6 w-3/4" />
          <Skeleton className="mt-4 h-4 w-1/2" />
          <Skeleton className="mt-6 h-12 w-full" />
        </div>
      ))}
    </div>
  );
}
