import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { FlaskConical } from "lucide-react";
import clsx from "clsx";
import { PageHeader } from "../../components/layout/PageHeader";
import { Notice } from "../../components/ui/Notice";
import { QueryError } from "../../components/ui/QueryError";
import { SectionLabel } from "../../components/ui/SectionLabel";
import { Skeleton } from "../../components/ui/Skeleton";
import { api } from "../../lib/api";
import { formatDate, formatPct } from "../../lib/format";
import type { EvalMetric, EvalsData } from "../../lib/types";

const fmt = (m: Pick<EvalMetric, "format">, v: number) => (m.format === "pct" ? formatPct(v) : v.toFixed(3));

export function EvalsPage() {
  const q = useQuery({ queryKey: ["evals"], queryFn: () => api<EvalsData>("/evals/latest") });

  return (
    <div>
      <PageHeader label="Evals" title="How well the answers hold up">
        Every night we replay a fixed set of questions against the article index and score retrieval, grounding and the rubric scorer.
      </PageHeader>
      {q.isPending ? (
        <EvalsSkeleton />
      ) : q.isError ? (
        <QueryError title="Couldn't load the latest eval run" error={q.error} onRetry={() => q.refetch()} retrying={q.isRefetching} />
      ) : !q.data.run ? (
        <Notice icon={FlaskConical} title="No eval runs yet" className="max-w-reading">
          Run <code className="skeu-well rounded px-1 font-mono text-meta">uv run python -m scripts.run_evals</code> in the backend folder. Results appear here when it finishes.
        </Notice>
      ) : (
        <Filled data={q.data} />
      )}
    </div>
  );
}

function Filled({ data }: { data: EvalsData }) {
  const run = data.run!;
  return (
    <div className="grid gap-14">
      <p className="-mt-6 font-mono text-meta text-ink-soft">
        {run.id} · {formatDate(run.date)} · commit {run.commit} · {run.questions} questions
      </p>

      <section aria-labelledby="metrics">
        <SectionLabel index={1} as="h2" id="metrics">
          Latest run
        </SectionLabel>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[560px] border-collapse text-left text-small">
            <thead>
              <tr className="border-b border-ink text-meta text-ink-soft">
                <th scope="col" className="py-2 pr-6 font-normal">Metric</th>
                <th scope="col" className="py-2 pr-6 text-right font-normal">Value</th>
                <th scope="col" className="py-2 pr-6 text-right font-normal">vs last run</th>
                <th scope="col" className="py-2 font-normal">What it means</th>
              </tr>
            </thead>
            <tbody>
              {data.metrics.map((m) => (
                <tr key={m.key} className="border-b border-rule align-top">
                  <th scope="row" className="whitespace-nowrap py-3.5 pr-6 font-medium">{m.label}</th>
                  <td className="py-3.5 pr-6 text-right font-mono tabular-nums">{fmt(m, m.value)}</td>
                  <td className="whitespace-nowrap py-3.5 pr-6 text-right font-mono text-meta tabular-nums text-ink-soft">
                    {m.delta > 0 ? "+" : m.delta < 0 ? "−" : ""}
                    {fmt(m, Math.abs(m.delta))}
                  </td>
                  <td className="max-w-[44ch] py-3.5 text-meta text-ink-soft">{m.explain}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="grid gap-14 lg:grid-cols-12 lg:gap-12">
        <section aria-labelledby="ablation" className="lg:col-span-7">
          <SectionLabel index={2} as="h2" id="ablation">
            Ablation
          </SectionLabel>
          <p className="mt-2 max-w-[56ch] text-meta text-ink-faint-text">Same questions, three retrieval set-ups. Each step adds one thing to the one above.</p>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[460px] border-collapse text-left text-small">
              <thead>
                <tr className="border-b border-ink text-meta text-ink-soft">
                  <th scope="col" className="py-2 pr-4 font-normal">Retrieval</th>
                  <th scope="col" className="py-2 pr-4 text-right font-normal">Recall@5</th>
                  <th scope="col" className="py-2 pr-4 text-right font-normal">MRR</th>
                  <th scope="col" className="py-2 text-right font-normal">Faithfulness</th>
                </tr>
              </thead>
              <tbody>
                {data.ablation.map((row, i) => {
                  const best = i === data.ablation.length - 1;
                  return (
                    <tr key={row.config} className="border-b border-rule">
                      <th scope="row" className={clsx("py-3 pr-4 text-left", best ? "font-medium" : "font-normal")}>
                        {row.config}
                        {best && <span className="ml-2 font-mono text-[11px] text-ink-faint-text">current</span>}
                      </th>
                      <td className="py-3 pr-4 text-right font-mono tabular-nums">{formatPct(row.recall5)}</td>
                      <td className="py-3 pr-4 text-right font-mono tabular-nums">{row.mrr.toFixed(3)}</td>
                      <td className="py-3 text-right font-mono tabular-nums">{formatPct(row.faithfulness)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        <section aria-labelledby="trend" className="lg:col-span-5">
          <SectionLabel index={3} as="h2" id="trend">
            Faithfulness over runs
          </SectionLabel>
          <TrendChart points={data.history} />
        </section>
      </div>
    </div>
  );
}

/** Single-series line: no legend (the heading names it), hover/focus tooltip, table fallback. */
function TrendChart({ points }: { points: EvalsData["history"] }) {
  const [active, setActive] = useState<number | null>(null);
  const [showTable, setShowTable] = useState(false);
  const W = 440;
  const H = 200;
  const pad = { l: 40, r: 12, t: 16, b: 28 };
  const values = points.map((p) => p.faithfulness);
  const min = Math.floor(Math.min(...values) * 20) / 20;
  const max = Math.ceil(Math.max(...values) * 20) / 20;
  const x = (i: number) => pad.l + (i / Math.max(1, points.length - 1)) * (W - pad.l - pad.r);
  const y = (v: number) => pad.t + (1 - (v - min) / (max - min || 1)) * (H - pad.t - pad.b);
  const ticks = [min, (min + max) / 2, max];
  const path = points.map((p, i) => `${i ? "L" : "M"}${x(i)},${y(p.faithfulness)}`).join(" ");
  const a = active === null ? null : points[active];

  return (
    <div className="mt-4">
      <div className="relative">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`Faithfulness rose from ${formatPct(values[0])} to ${formatPct(values[values.length - 1])} over ${points.length} runs.`} onMouseLeave={() => setActive(null)}>
          {ticks.map((t) => (
            <g key={t}>
              <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} stroke="var(--rule)" strokeWidth={1} />
              <text x={pad.l - 8} y={y(t)} dy="0.32em" textAnchor="end" className="fill-[var(--ink-faint-text)] font-mono text-[10px]">
                {Math.round(t * 100)}%
              </text>
            </g>
          ))}
          {a && active !== null && <line x1={x(active)} x2={x(active)} y1={pad.t} y2={H - pad.b} stroke="var(--ink-faint)" strokeWidth={1} strokeDasharray="2 3" />}
          <path d={path} fill="none" stroke="var(--ink)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
          {points.map((p, i) => (
            <g key={p.run}>
              {/* Larger invisible hit target than the mark. */}
              <rect
                x={x(i) - 18}
                y={pad.t}
                width={36}
                height={H - pad.t - pad.b}
                fill="transparent"
                tabIndex={0}
                aria-label={`${p.run}, ${formatDate(p.date)}: ${formatPct(p.faithfulness)}`}
                onMouseEnter={() => setActive(i)}
                onFocus={() => setActive(i)}
                onBlur={() => setActive(null)}
              />
              <circle cx={x(i)} cy={y(p.faithfulness)} r={active === i ? 5 : 4} fill="var(--ink)" stroke="var(--paper)" strokeWidth={2} pointerEvents="none" />
            </g>
          ))}
          <text x={pad.l} y={H - 8} className="fill-[var(--ink-faint-text)] font-mono text-[10px]">
            {formatDate(points[0].date)}
          </text>
          <text x={W - pad.r} y={H - 8} textAnchor="end" className="fill-[var(--ink-faint-text)] font-mono text-[10px]">
            {formatDate(points[points.length - 1].date)}
          </text>
        </svg>
        {a && active !== null && (
          <div
            role="status"
            className="pointer-events-none absolute top-0 -translate-x-1/2 skeu-raised rounded px-2.5 py-1.5 font-mono text-[11px]"
            style={{ left: `${(x(active) / W) * 100}%` }}
          >
            <p className="text-ink-soft">{a.run} · {formatDate(a.date)}</p>
            <p className="text-ink">{formatPct(a.faithfulness)}</p>
          </div>
        )}
      </div>
      <button type="button" onClick={() => setShowTable((s) => !s)} aria-expanded={showTable} className="mt-3 rounded text-meta text-ink-soft underline underline-offset-4 hover:text-ink">
        {showTable ? "Hide table" : "Show as table"}
      </button>
      {showTable && (
        <table className="mt-3 w-full border-collapse text-left text-meta">
          <thead>
            <tr className="border-b border-ink text-ink-soft">
              <th scope="col" className="py-1.5 font-normal">Run</th>
              <th scope="col" className="py-1.5 font-normal">Date</th>
              <th scope="col" className="py-1.5 text-right font-normal">Faithfulness</th>
            </tr>
          </thead>
          <tbody>
            {points.map((p) => (
              <tr key={p.run} className="border-b border-rule">
                <td className="py-1.5 font-mono">{p.run}</td>
                <td className="py-1.5 font-mono text-ink-soft">{formatDate(p.date)}</td>
                <td className="py-1.5 text-right font-mono">{formatPct(p.faithfulness)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

function EvalsSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading eval results" className="grid gap-4">
      <Skeleton className="h-3 w-80" />
      {Array.from({ length: 5 }, (_, i) => (
        <Skeleton key={i} className="h-10 w-full" />
      ))}
      <div className="mt-8 grid gap-8 lg:grid-cols-12">
        <Skeleton className="h-40 lg:col-span-7" />
        <Skeleton className="h-40 lg:col-span-5" />
      </div>
    </div>
  );
}
