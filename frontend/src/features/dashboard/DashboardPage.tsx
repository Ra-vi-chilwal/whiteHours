import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { ArrowRight, Inbox, Keyboard, Mic } from "lucide-react";
import { Card } from "../../components/ui/Card";
import { Notice } from "../../components/ui/Notice";
import { QueryError } from "../../components/ui/QueryError";
import { ScoreBar, ScoreValue } from "../../components/ui/ScoreBar";
import { SectionLabel } from "../../components/ui/SectionLabel";
import { Skeleton } from "../../components/ui/Skeleton";
import { TextLink } from "../../components/ui/TextLink";
import { ReadingList } from "../../components/report/ReadingList";
import { api } from "../../lib/api";
import { formatDate, formatDuration, greeting, relativeDays } from "../../lib/format";
import type { DashboardData } from "../../lib/types";
import { useAuth } from "../auth/useAuth";

const primaryLink =
  "skeu-btn skeu-btn-primary inline-flex h-11 items-center gap-2 rounded px-5 text-small no-underline";
const secondaryLink =
  "skeu-btn inline-flex h-11 items-center gap-2 rounded px-5 text-small font-medium";

export function DashboardPage() {
  const name = useAuth((s) => s.user?.name);
  const q = useQuery({ queryKey: ["dashboard"], queryFn: () => api<DashboardData>("/dashboard") });

  return (
    <div>
      <Greeting name={name} data={q.data} loading={q.isPending} />
      {q.isPending ? (
        <DashboardSkeleton />
      ) : q.isError ? (
        <QueryError title="Couldn't load your dashboard" error={q.error} onRetry={() => q.refetch()} retrying={q.isRefetching} />
      ) : q.data.recent.length === 0 ? (
        <NewUser />
      ) : (
        <Filled data={q.data} />
      )}
    </div>
  );
}

function Greeting({ name, data, loading }: { name?: string; data?: DashboardData; loading: boolean }) {
  return (
    <div className="pb-10">
      <h1 className="text-h2 sm:text-h1">
        {greeting()}
        {name ? `, ${name}` : ""}.
      </h1>
      <div className="mt-3 h-6 text-small text-ink-soft">
        {loading ? (
          <Skeleton className="h-4 w-64" />
        ) : data?.lastSession ? (
          <p>
            Last session: {data.lastSession.topic}, {relativeDays(data.lastSession.date)}.
          </p>
        ) : (
          data && <p>No sessions yet.</p>
        )}
      </div>
    </div>
  );
}

function NewUser() {
  return (
    <div className="max-w-reading">
      <Notice
        icon={Inbox}
        title="No interviews yet"
        action={
          <Link to="/interview/new" className={primaryLink}>
            Start a mock interview
          </Link>
        }
      >
        Your first one takes about 20 minutes. Four questions, each followed by one push-back, then a written report.
      </Notice>
    </div>
  );
}

function Filled({ data }: { data: DashboardData }) {
  return (
    <div className="grid gap-12 lg:grid-cols-12 lg:gap-16">
      <div className="grid gap-12 lg:col-span-7">
        <Card className="p-6 sm:p-8">
          <SectionLabel index={1}>Next session</SectionLabel>
          <h2 className="mt-4 text-h2">Start a mock interview</h2>
          <p className="mt-2 max-w-[52ch] text-small text-ink-soft">
            4 questions, about 20 minutes. Topics lean toward your weak spots unless you pick your own.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Link to="/interview/new" className={primaryLink}>
              Start a mock interview
            </Link>
            {data.unfinished && (
              <Link to={`/interview/${data.unfinished.id}`} className={secondaryLink}>
                Resume unfinished interview
                <ArrowRight aria-hidden="true" strokeWidth={1.5} className="h-4 w-4" />
              </Link>
            )}
          </div>
          {data.unfinished && (
            <p className="mt-4 font-mono text-[11px] text-ink-faint-text">
              Q{data.unfinished.index} of {data.unfinished.total} · {data.unfinished.topic} · paused {relativeDays(data.unfinished.pausedAt)}
            </p>
          )}
        </Card>

        <section aria-labelledby="recent">
          <SectionLabel index={3} as="h2" id="recent">
            Recent sessions
          </SectionLabel>
          <RecentTable rows={data.recent} />
          <p className="mt-4 text-meta">
            <TextLink to="/history">All interviews</TextLink>
          </p>
        </section>
      </div>

      <div className="grid content-start gap-12 lg:col-span-5">
        <section aria-labelledby="weak">
          <SectionLabel index={2} as="h2" id="weak">
            Your weak spots
          </SectionLabel>
          {data.weakSpots.length ? (
            <ul className="mt-4 divide-y divide-rule border-y border-rule">
              {data.weakSpots.map((w) => (
                <li key={w.topic} className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2 py-3 sm:grid-cols-[140px_1fr_auto]">
                  <span className="text-small">{w.topic}</span>
                  <span className="order-3 col-span-2 sm:order-none sm:col-span-1">
                    <ScoreBar value={w.score} label={`${w.topic} average score`} />
                  </span>
                  <TextLink to={`/interview/new?topic=${encodeURIComponent(w.topic)}`} className="text-meta">
                    Practise this<span className="sr-only">: {w.topic}</span>
                  </TextLink>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 text-small text-ink-soft">Weak spots show up after three scored answers.</p>
          )}
          <p className="mt-3 text-meta text-ink-faint-text">Average of rubric scores over your last 5 sessions.</p>
        </section>

        <section aria-labelledby="read">
          <SectionLabel index={4} as="h2" id="read">
            Read next
          </SectionLabel>
          <div className="mt-4">
            <ReadingList items={data.readNext} />
          </div>
        </section>
      </div>
    </div>
  );
}

function RecentTable({ rows }: { rows: DashboardData["recent"] }) {
  return (
    <div className="mt-4 overflow-x-auto">
      <table className="w-full min-w-[520px] border-collapse text-left text-small">
        <caption className="sr-only">Your four most recent interviews</caption>
        <thead>
          <tr className="border-b border-ink text-meta text-ink-soft">
            <th scope="col" className="py-2 pr-4 font-normal">Date</th>
            <th scope="col" className="py-2 pr-4 font-normal">Topics</th>
            <th scope="col" className="py-2 pr-4 text-right font-normal">Score</th>
            <th scope="col" className="py-2 pr-4 text-right font-normal">Duration</th>
            <th scope="col" className="py-2 font-normal"><span className="sr-only">Report</span></th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id} className="border-b border-rule">
              <td className="whitespace-nowrap py-3 pr-4 font-mono text-meta text-ink-soft">{formatDate(r.date)}</td>
              <td className="py-3 pr-4">
                <span className="inline-flex items-center gap-2">
                  {r.mode === "voice" ? (
                    <Mic aria-label="Voice" strokeWidth={1.5} className="h-3.5 w-3.5 text-ink-faint" />
                  ) : (
                    <Keyboard aria-label="Text" strokeWidth={1.5} className="h-3.5 w-3.5 text-ink-faint" />
                  )}
                  {r.topics.join(", ")}
                </span>
              </td>
              <td className="py-3 pr-4 text-right"><ScoreValue value={r.overall} /></td>
              <td className="whitespace-nowrap py-3 pr-4 text-right font-mono text-meta text-ink-soft">{formatDuration(r.duration_sec)}</td>
              <td className="py-3 text-right">
                <TextLink to={`/interview/${r.id}/report`} className="text-meta">
                  Report<span className="sr-only"> for {formatDate(r.date)}</span>
                </TextLink>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading your dashboard" className="grid gap-12 lg:grid-cols-12 lg:gap-16">
      <div className="grid gap-12 lg:col-span-7">
        <Card className="p-6 sm:p-8">
          <Skeleton className="h-3 w-28" />
          <Skeleton className="mt-5 h-8 w-72" />
          <Skeleton className="mt-3 h-4 w-full max-w-md" />
          <Skeleton className="mt-6 h-11 w-52" />
        </Card>
        <div>
          <Skeleton className="h-3 w-32" />
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="mt-4 h-6 w-full" />
          ))}
        </div>
      </div>
      <div className="grid content-start gap-4 lg:col-span-5">
        <Skeleton className="h-3 w-32" />
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-6 w-full" />
        ))}
        <Skeleton className="mt-8 h-3 w-24" />
        {Array.from({ length: 3 }, (_, i) => (
          <Skeleton key={i} className="h-14 w-full" />
        ))}
      </div>
    </div>
  );
}
