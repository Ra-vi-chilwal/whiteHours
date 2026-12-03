import clsx from "clsx";

/** Score colours are the only place --good / --ok / --weak appear. */
export function scoreTone(value: number, max = 5) {
  const r = value / max;
  return r < 0.5 ? "weak" : r < 0.7 ? "ok" : "good";
}

const fill = { weak: "bg-weak", ok: "bg-ok", good: "bg-good" } as const;
const text = { weak: "text-weak", ok: "text-ok", good: "text-good" } as const;

export function ScoreBar({ value, max = 5, label }: { value: number; max?: number; label: string }) {
  const tone = scoreTone(value, max);
  return (
    <div className="flex items-center gap-3">
      <div
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={value}
        aria-valuetext={`${value.toFixed(1)} out of ${max}`}
        className="skeu-well h-2 w-full max-w-[160px] overflow-hidden rounded-full"
      >
        <div className={clsx("h-full rounded-full shadow-[inset_0_1px_0_rgb(255_255_255/0.45)]", fill[tone])} style={{ width: `${(value / max) * 100}%` }} />
      </div>
      <span aria-hidden="true" className="w-14 shrink-0 font-mono text-meta text-ink">
        {value.toFixed(1)}
        <span className="text-ink-faint-text">/{max}</span>
      </span>
    </div>
  );
}

/** "4/5" in mono, coloured by tone. */
export function ScoreValue({ value, max = 5, className }: { value: number; max?: number; className?: string }) {
  return (
    <span className={clsx("font-mono tabular-nums", text[scoreTone(value, max)], className)}>
      {Number.isInteger(value) ? value : value.toFixed(1)}
      <span className="text-ink-faint-text">/{max}</span>
    </span>
  );
}
