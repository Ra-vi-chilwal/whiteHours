import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { History, Keyboard, Mic, SearchX } from "lucide-react";
import { PageHeader } from "../../components/layout/PageHeader";
import { Button } from "../../components/ui/Button";
import { Input, Select } from "../../components/ui/Field";
import { Notice } from "../../components/ui/Notice";
import { QueryError } from "../../components/ui/QueryError";
import { ScoreValue } from "../../components/ui/ScoreBar";
import { SegmentedControl } from "../../components/ui/SegmentedControl";
import { Skeleton } from "../../components/ui/Skeleton";
import { api } from "../../lib/api";
import { formatDate, formatDuration } from "../../lib/format";
import type { SessionSummary } from "../../lib/types";
import { TOPICS } from "../../mocks/fixtures/bank";

type ModeFilter = "all" | "text" | "voice";

export function HistoryPage() {
  const q = useQuery({ queryKey: ["interviews"], queryFn: () => api<SessionSummary[]>("/interviews") });
  const [topic, setTopic] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [mode, setMode] = useState<ModeFilter>("all");

  const rows = useMemo(
    () =>
      (q.data ?? []).filter((r) => {
        const d = r.date.slice(0, 10);
        return (!topic || r.topics.includes(topic)) && (!from || d >= from) && (!to || d <= to) && (mode === "all" || r.mode === mode);
      }),
    [q.data, topic, from, to, mode],
  );

  const filtered = !!(topic || from || to || mode !== "all");
  const clear = () => {
    setTopic("");
    setFrom("");
    setTo("");
    setMode("all");
  };

  return (
    <div>
      <PageHeader label="History" title="Past interviews">
        {q.data && q.data.length > 0 && (
          <span>
            <span className="font-mono">{q.data.length}</span> finished interviews. Select a row to read its report.
          </span>
        )}
      </PageHeader>

      {q.isPending ? (
        <HistorySkeleton />
      ) : q.isError ? (
        <QueryError title="Couldn't load your interviews" error={q.error} onRetry={() => q.refetch()} retrying={q.isRefetching} />
      ) : q.data.length === 0 ? (
        <div className="max-w-reading">
          <Notice
            icon={History}
            title="Finished interviews show up here."
            action={
              <Link to="/interview/new" className="skeu-btn skeu-btn-primary inline-flex h-11 items-center gap-2 rounded px-5 text-small no-underline">
                Start interview
              </Link>
            }
          >
            Each one gets a written report you can come back to.
          </Notice>
        </div>
      ) : (
        <>
          <div className="grid gap-4 border-y border-rule py-5 sm:grid-cols-2 lg:grid-cols-[200px_160px_160px_auto_1fr] lg:items-end">
            <Select label="Topic" value={topic} onChange={(e) => setTopic(e.target.value)}>
              <option value="">All topics</option>
              {TOPICS.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </Select>
            <Input label="From" type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} />
            <Input label="To" type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} />
            <SegmentedControl
              name="history-mode"
              legend="Mode"
              value={mode}
              onChange={setMode}
              options={[
                { value: "all", label: "All" },
                { value: "text", label: "Text" },
                { value: "voice", label: "Voice" },
              ]}
            />
            {filtered && (
              <div className="lg:justify-self-end">
                <Button variant="ghost" size="sm" onClick={clear}>
                  Clear filters
                </Button>
              </div>
            )}
          </div>

          <p className="sr-only" aria-live="polite">
            {rows.length} interviews shown
          </p>

          {rows.length === 0 ? (
            <Notice icon={SearchX} title="No interviews match these filters" className="mt-6 max-w-reading border-t-0" action={<Button onClick={clear}>Clear filters</Button>}>
              Try a wider date range or a different topic.
            </Notice>
          ) : (
            <HistoryTable rows={rows} />
          )}
        </>
      )}
    </div>
  );
}

function HistoryTable({ rows }: { rows: SessionSummary[] }) {
  const navigate = useNavigate();
  return (
    <div className="mt-2 overflow-x-auto">
      <table className="w-full min-w-[640px] border-collapse text-left text-small">
        <caption className="sr-only">Past interviews. Each date links to its report.</caption>
        <thead>
          <tr className="border-b border-ink text-meta text-ink-soft">
            <th scope="col" className="py-3 pr-4 font-normal">Date</th>
            <th scope="col" className="py-3 pr-4 font-normal">Topics</th>
            <th scope="col" className="py-3 pr-4 font-normal">Mode</th>
            <th scope="col" className="py-3 pr-4 text-right font-normal">Score</th>
            <th scope="col" className="py-3 text-right font-normal">Duration</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr
              key={r.id}
              onClick={() => navigate(`/interview/${r.id}/report`)}
              className="cursor-pointer border-b border-rule transition-colors duration-150 hover:bg-raised/70"
            >
              <td className="whitespace-nowrap py-3.5 pr-4">
                {/* The link is the keyboard and screen-reader path; the row click is a mouse shortcut. */}
                <Link to={`/interview/${r.id}/report`} className="rounded font-mono text-meta text-ink" onClick={(e) => e.stopPropagation()}>
                  {formatDate(r.date)}
                </Link>
              </td>
              <td className="py-3.5 pr-4">{r.topics.join(", ")}</td>
              <td className="py-3.5 pr-4">
                <span className="inline-flex items-center gap-2 text-meta text-ink-soft">
                  {r.mode === "voice" ? <Mic aria-hidden="true" strokeWidth={1.5} className="h-4 w-4" /> : <Keyboard aria-hidden="true" strokeWidth={1.5} className="h-4 w-4" />}
                  {r.mode === "voice" ? "Voice" : "Text"}
                </span>
              </td>
              <td className="py-3.5 pr-4 text-right">
                <ScoreValue value={r.overall} />
              </td>
              <td className="whitespace-nowrap py-3.5 text-right font-mono text-meta text-ink-soft">{formatDuration(r.duration_sec)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function HistorySkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading interviews">
      <div className="flex gap-4 border-y border-rule py-5">
        <Skeleton className="h-11 w-48" />
        <Skeleton className="h-11 w-40" />
        <Skeleton className="h-11 w-40" />
      </div>
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} className="flex gap-6 border-b border-rule py-4">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-4 flex-1" />
          <Skeleton className="h-4 w-16" />
        </div>
      ))}
    </div>
  );
}
