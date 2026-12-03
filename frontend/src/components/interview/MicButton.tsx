import { Loader, Mic, MicOff, Square } from "lucide-react";
import clsx from "clsx";
import type { MicStatus } from "../../lib/speech";

const LABEL: Record<MicStatus, string> = {
  idle: "Press to answer",
  listening: "Listening…",
  paused: "Paused",
  processing: "Processing…",
  error: "Mic unavailable",
};

/** The only round element in the app. Space or Enter toggles it when focused. */
export function MicButton({
  status,
  onToggle,
  disabled,
  disabledReason,
}: {
  status: MicStatus;
  onToggle: () => void;
  disabled?: boolean;
  disabledReason?: string;
}) {
  const live = status === "listening";
  const Icon = status === "processing" ? Loader : status === "error" ? MicOff : live ? Square : Mic;
  return (
    <div className="flex flex-col items-center gap-3">
      <button
        type="button"
        onClick={onToggle}
        disabled={disabled || status === "processing"}
        aria-pressed={live}
        aria-label={live ? "Stop recording" : "Start recording"}
        className={clsx(
          "skeu-btn flex h-20 w-20 items-center justify-center rounded-full disabled:cursor-not-allowed",
          live && "skeu-btn-primary !text-accent [box-shadow:var(--shadow-pressed),0_0_0_6px_var(--btn-primary-glow)]",
        )}
      >
        <Icon aria-hidden="true" strokeWidth={1.5} className={clsx("h-7 w-7", status === "processing" && "motion-safe:animate-spin")} />
      </button>
      <p aria-live="polite" className={clsx("font-mono text-meta", live ? "text-accent" : "text-ink-soft")}>
        {disabled && disabledReason ? disabledReason : LABEL[status]}
      </p>
    </div>
  );
}
