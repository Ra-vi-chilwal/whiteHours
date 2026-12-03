import { CheckCircle2, Circle, Lock } from "lucide-react";
import clsx from "clsx";
import type { RubricPoint } from "../../lib/types";

/** Locked until the answer is scored, so you can't read the answer key first. */
export function RubricList({ size, points }: { size: number; points: RubricPoint[] | null }) {
  const locked = !points;
  return (
    <section aria-labelledby="rubric-heading">
      <div className="flex items-baseline justify-between">
        <h2 id="rubric-heading" className="label-mono">
          Rubric
        </h2>
        <span className="font-mono text-[11px] text-ink-faint-text">
          {locked ? `${size} points` : `${points.filter((p) => p.covered).length}/${points.length} covered`}
        </span>
      </div>
      <ul className={clsx("mt-3 divide-y divide-rule border-y border-rule", locked && "select-none")}>
        {(points ?? Array.from({ length: size }, (_, i) => ({ point: `Point ${i + 1}`, covered: false }))).map((p, i) => (
          <li key={i} className="flex gap-3 py-2.5 text-meta">
            {locked ? (
              <Circle aria-hidden="true" strokeWidth={1.5} className="mt-0.5 h-4 w-4 shrink-0 text-rule" />
            ) : p.covered ? (
              <CheckCircle2 aria-hidden="true" strokeWidth={1.5} className="mt-0.5 h-4 w-4 shrink-0 text-good" />
            ) : (
              <Circle aria-hidden="true" strokeWidth={1.5} className="mt-0.5 h-4 w-4 shrink-0 text-weak" />
            )}
            <span className={locked ? "text-ink-faint-text" : p.covered ? "text-ink" : "text-weak"}>
              {locked ? <span aria-hidden="true">{p.point} · hidden</span> : p.point}
              {!locked && <span className="sr-only">{p.covered ? " (covered)" : " (missed)"}</span>}
            </span>
          </li>
        ))}
      </ul>
      {locked && (
        <p className="mt-3 flex items-center gap-2 text-meta text-ink-faint-text">
          <Lock aria-hidden="true" strokeWidth={1.5} className="h-3.5 w-3.5" />
          Unlocks after you answer.
        </p>
      )}
    </section>
  );
}
