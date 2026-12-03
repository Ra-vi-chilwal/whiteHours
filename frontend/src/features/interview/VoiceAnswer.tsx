import { useEffect } from "react";
import { Keyboard, RotateCcw } from "lucide-react";
import { AnswerBox } from "../../components/interview/AnswerBox";
import { MicButton } from "../../components/interview/MicButton";
import { Waveform } from "../../components/interview/Waveform";
import { Button } from "../../components/ui/Button";
import { useDictation, type MicStatus } from "../../lib/speech";
import { voiceStats } from "../../lib/format";
import type { Score } from "../../lib/types";

export function VoiceAnswer({
  questionId,
  agentSpeaking,
  submitting,
  onSubmit,
  onSwitchToText,
  onLiveText,
  onStatus,
}: {
  questionId: string;
  agentSpeaking: boolean;
  submitting: boolean;
  onSubmit: (text: string, voice: NonNullable<Score["voice"]>) => void;
  onSwitchToText: () => void;
  onLiveText: (text: string) => void;
  onStatus: (s: MicStatus) => void;
}) {
  const d = useDictation();

  // New question: start clean.
  useEffect(() => {
    d.reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [questionId]);

  useEffect(() => onStatus(submitting ? "processing" : d.status), [d.status, submitting, onStatus]);

  useEffect(() => {
    onLiveText(d.status === "listening" ? `${d.finalText} ${d.interim}`.trim() : "");
  }, [d.finalText, d.interim, d.status, onLiveText]);

  const toggle = () => (d.status === "listening" ? d.stop() : d.start());
  const stopped = d.status === "paused" && d.finalText.trim().length > 0;

  return (
    <div>
      <div className="skeu-card flex flex-col items-center gap-6 rounded-card px-6 py-8">
        <MicButton
          status={submitting ? "processing" : d.status}
          onToggle={toggle}
          disabled={agentSpeaking}
          disabledReason="Interviewer is speaking…"
        />
        <Waveform active={d.status === "listening"} className="max-w-md" />
        <p className="text-center text-meta text-ink-faint-text">
          Press <span className="font-mono">Space</span> on the mic to start or stop. Recording stops after 3 seconds of silence.
        </p>
      </div>

      {d.status === "error" && (
        <div role="alert" className="skeu-well mt-4 flex flex-wrap items-center justify-between gap-3 rounded border border-rule px-4 py-3">
          <p className="text-meta text-ink">{d.error}</p>
          <Button size="sm" onClick={onSwitchToText}>
            <Keyboard aria-hidden="true" strokeWidth={1.5} className="h-4 w-4" />
            Switch to text
          </Button>
        </div>
      )}

      {stopped && (
        <div className="mt-6">
          <AnswerBox
            questionId={`${questionId}-voice`}
            initial={d.finalText}
            label="Edit before sending"
            placeholder="Fix any words the browser misheard."
            submitting={submitting}
            onSubmit={(text) => onSubmit(text, voiceStats(text, d.duration))}
          />
          <Button variant="ghost" size="sm" className="mt-2" onClick={d.reset} disabled={submitting}>
            <RotateCcw aria-hidden="true" strokeWidth={1.5} className="h-4 w-4" />
            Record again
          </Button>
        </div>
      )}
    </div>
  );
}
