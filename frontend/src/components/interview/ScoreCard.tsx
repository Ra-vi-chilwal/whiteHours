import { motion } from "framer-motion";
import { Check, Minus } from "lucide-react";
import type { Score, Source } from "../../lib/types";
import { formatDuration } from "../../lib/format";
import { ScoreValue } from "../ui/ScoreBar";
import { CitationChip } from "../citations/Citations";
import { Card } from "../ui/Card";

export function ScoreLine({ score }: { score: Score }) {
  const parts = [
    ["Correctness", score.correctness],
    ["Depth", score.depth],
    ["Communication", score.communication],
  ] as const;
  return (
    <p className="flex flex-wrap gap-x-5 gap-y-1 font-mono text-meta">
      {parts.map(([label, v]) => (
        <span key={label}>
          <span className="text-ink-soft">{label} </span>
          <ScoreValue value={v} />
        </span>
      ))}
    </p>
  );
}

export function CoveredMissed({ score }: { score: Score }) {
  return (
    <div className="grid gap-6 sm:grid-cols-2">
      <div>
        <h3 className="label-mono">What you covered</h3>
        {score.covered.length ? (
          <ul className="mt-2 grid gap-1.5 text-small">
            {score.covered.map((c) => (
              <li key={c} className="flex gap-2">
                <Check aria-hidden="true" strokeWidth={1.5} className="mt-1 h-4 w-4 shrink-0 text-good" />
                {c}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-small text-ink-soft">None of the rubric points yet.</p>
        )}
      </div>
      <div>
        <h3 className="label-mono">What you missed</h3>
        {score.missing.length ? (
          <ul className="mt-2 grid gap-1.5 text-small text-weak">
            {score.missing.map((m) => (
              <li key={m} className="flex gap-2">
                <Minus aria-hidden="true" strokeWidth={1.5} className="mt-1 h-4 w-4 shrink-0" />
                {m}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-small text-ink-soft">Nothing. Every point covered.</p>
        )}
      </div>
    </div>
  );
}

/** Slides in after each answer. */
export function ScoreCard({ score, onOpenSource, action }: { score: Score; onOpenSource: (s: Source) => void; action: React.ReactNode }) {
  const verdict =
    score.missing.length === 0
      ? "Solid answer. Nothing on the rubric missed."
      : score.missing.length === 1
        ? `Solid answer. You missed one thing: ${score.missing[0].toLowerCase()}.`
        : `${score.covered.length} of ${score.rubric.length} points covered.`;

  return (
    <motion.section
      aria-labelledby="score-heading"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: "easeOut" }}
    >
      <Card className="p-6">
        <p className="label-mono" id="score-heading">
          Score
        </p>
        <p className="mt-2 font-serif text-h3">{verdict}</p>
        <div className="mt-4">
          <ScoreLine score={score} />
        </div>
        {score.voice && (
          <p className="mt-2 font-mono text-meta text-ink-soft">
            {score.voice.wpm} wpm · {score.voice.fillers} filler words · {formatDuration(score.voice.duration_sec)}
          </p>
        )}
        <div className="mt-6 border-t border-rule pt-5">
          <CoveredMissed score={score} />
        </div>
        <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-rule pt-4">
          <p className="text-meta text-ink-soft">
            Evidence:
            {score.evidence.map((s) => (
              <span key={s.n}>
                <CitationChip n={s.n} onOpen={() => onOpenSource(s)} />
                <span className="font-mono text-[12px]">{s.company}</span>
              </span>
            ))}
          </p>
          {action}
        </div>
      </Card>
    </motion.section>
  );
}
