import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, Flag, Keyboard, ListChecks, Mic } from "lucide-react";
import { AnswerBox } from "../../components/interview/AnswerBox";
import { QuestionCard } from "../../components/interview/QuestionCard";
import { RubricList } from "../../components/interview/RubricList";
import { ScoreCard } from "../../components/interview/ScoreCard";
import { TranscriptPanel } from "../../components/interview/TranscriptPanel";
import { SourcePanel } from "../../components/citations/Citations";
import { Button } from "../../components/ui/Button";
import { Dialog } from "../../components/ui/Dialog";
import { FormError } from "../auth/AuthPieces";
import { Notice } from "../../components/ui/Notice";
import { QueryError } from "../../components/ui/QueryError";
import { SegmentedControl } from "../../components/ui/SegmentedControl";
import { Skeleton } from "../../components/ui/Skeleton";
import { Tabs } from "../../components/ui/Tabs";
import { api, ApiError } from "../../lib/api";
import { clock } from "../../lib/format";
import { speak, stopSpeaking, type MicStatus } from "../../lib/speech";
import type { AnswerRequest, AnswerResponse, InterviewSession, Mode, Source } from "../../lib/types";
import { useIsDesktop } from "../../lib/useMediaQuery";
import { useSettings } from "../settings/useSettings";
import { elapsedNow, useInterview } from "./useInterview";
import { VoiceAnswer } from "./VoiceAnswer";

export function LivePage() {
  const { id = "" } = useParams();
  // Fresh from the server every time the page opens (gcTime 0), then the store owns the live state.
  const q = useQuery({ queryKey: ["interview", id], queryFn: () => api<InterviewSession>(`/interview/${id}`), staleTime: Infinity, gcTime: 0 });
  const load = useInterview((s) => s.load);
  const loadedId = useInterview((s) => s.id);

  useEffect(() => {
    if (q.data && q.data.id !== loadedId) load(q.data);
  }, [q.data, loadedId, load]);

  useEffect(() => () => stopSpeaking(), []);

  if (q.isPending) return <LiveSkeleton />;
  if (q.isError) return <QueryError title="Couldn't load this interview" error={q.error} onRetry={() => q.refetch()} retrying={q.isRefetching} />;
  if (loadedId !== id) return <LiveSkeleton />;
  return <Live id={id} />;
}

function useTick(active: boolean) {
  const [, setN] = useState(0);
  useEffect(() => {
    if (!active) return;
    const t = window.setInterval(() => setN((n) => n + 1), 1000);
    return () => window.clearInterval(t);
  }, [active]);
}

/** Anything that shows interview results must refetch once this interview changes. */
function useInvalidateResults(id: string) {
  const qc = useQueryClient();
  return () => {
    qc.invalidateQueries({ queryKey: ["dashboard"] });
    qc.invalidateQueries({ queryKey: ["interviews"] });
    qc.invalidateQueries({ queryKey: ["report", id] });
  };
}

function Live({ id }: { id: string }) {
  const navigate = useNavigate();
  const invalidateResults = useInvalidateResults(id);
  const s = useInterview();
  const { voiceName, rate } = useSettings();
  const isDesktop = useIsDesktop();
  const [mic, setMic] = useState<MicStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const [source, setSource] = useState<Source | null>(null);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [rubricOpen, setRubricOpen] = useState(false);
  const [tab, setTab] = useState<"answer" | "transcript">("answer");

  useTick(s.stage !== "done");

  // Voice mode: the agent reads each new question aloud; the mic stays off until it finishes.
  useEffect(() => {
    if (s.mode !== "voice" || s.stage !== "answering" || !s.current) return;
    s.setAgentSpeaking(true);
    let cancelled = false;
    speak(s.current.text, { voiceName, rate }).then(() => !cancelled && s.setAgentSpeaking(false));
    return () => {
      cancelled = true;
      stopSpeaking();
      s.setAgentSpeaking(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.current?.id, s.mode]);

  const answer = useMutation({
    mutationFn: (body: AnswerRequest) => api<AnswerResponse>(`/interview/${id}/answer`, { method: "POST", body }),
    onMutate: () => {
      setError(null);
      s.submitting();
    },
    onSuccess: (res, body) => {
      s.scored(body.text, res);
      invalidateResults();
    },
    onError: (e) => {
      s.failed();
      setError(e instanceof ApiError ? e.message : "Couldn't score that answer. Your text is still here; try again.");
    },
  });

  const end = useMutation({
    mutationFn: () => api(`/interview/${id}/end`, { method: "POST" }),
    onSuccess: () => {
      s.finish();
      invalidateResults();
      navigate(`/interview/${id}/report`);
    },
  });

  const onLiveText = useCallback((t: string) => useInterview.getState().setInterim(t), []);
  const onStatus = useCallback((st: MicStatus) => setMic(st), []);

  if (s.stage === "done" && !s.score) {
    return (
      <div className="max-w-reading">
        <Notice
          icon={Flag}
          title="This interview has ended"
          action={
            <Link to={`/interview/${id}/report`} className="skeu-btn skeu-btn-primary inline-flex h-11 items-center gap-2 rounded px-5 text-small no-underline">
              Read the report
            </Link>
          }
        >
          The report is ready. You can start a new interview from the dashboard.
        </Notice>
      </div>
    );
  }

  const q = s.current;
  if (!q) return null;
  const elapsed = elapsedNow(s);
  const submitting = s.stage === "scoring";

  const nextLabel = !s.next ? "" : s.next.type === "followup" ? "Answer the follow-up" : s.next.type === "question" ? "Next question" : "See the report";

  const answerArea = (
    <div className="grid gap-8">
      <QuestionCard question={q} />
      {s.stage !== "scored" && (
        <>
          {s.mode === "text" ? (
            <AnswerBox key={q.id} questionId={q.id} submitting={submitting} onSubmit={(text) => answer.mutate({ text, mode: "text", question_id: q.id, duration_sec: Math.round(elapsed) })} />
          ) : (
            <VoiceAnswer
              questionId={q.id}
              agentSpeaking={s.agentSpeaking}
              submitting={submitting}
              onSubmit={(text, voice) => answer.mutate({ text, mode: "voice", question_id: q.id, duration_sec: voice.duration_sec, voice })}
              onSwitchToText={() => s.setMode("text")}
              onLiveText={onLiveText}
              onStatus={onStatus}
            />
          )}
          <FormError message={error} />
        </>
      )}
      {s.stage === "scored" && s.score && (
        <ScoreCard
          score={s.score}
          onOpenSource={setSource}
          action={
            <Button
              variant="primary"
              onClick={() => (s.next?.type === "done" ? navigate(`/interview/${id}/report`) : s.advance())}
            >
              {nextLabel}
              <ArrowRight aria-hidden="true" strokeWidth={1.5} className="h-4 w-4" />
            </Button>
          }
        />
      )}
    </div>
  );

  const rubric = <RubricList size={q.rubricSize} points={s.stage === "scored" && s.score ? s.score.rubric : null} />;
  const transcript = <TranscriptPanel lines={s.transcript} interim={s.interim} agentSpeaking={s.agentSpeaking} collapsible={isDesktop} />;

  return (
    <div>
      <TopBar
        label={`Q${q.index} of ${q.total} · ${q.topic}`}
        time={clock(elapsed)}
        recording={mic === "listening"}
        mode={s.mode}
        onMode={(m) => {
          stopSpeaking();
          s.setMode(m);
        }}
        onEnd={() => setConfirmEnd(true)}
        onRubric={isDesktop ? undefined : () => setRubricOpen(true)}
      />

      {isDesktop ? (
        <>
          <div className="mt-10 grid grid-cols-12 gap-12">
            <div className="col-span-8">{answerArea}</div>
            <aside className="col-span-4">
              <div className="sticky top-8">{rubric}</div>
            </aside>
          </div>
          <div className="mt-12">{transcript}</div>
        </>
      ) : (
        <Tabs
          className="mt-6"
          label="Interview"
          value={tab}
          onChange={setTab}
          items={[
            { value: "answer", label: "Answer", panel: answerArea },
            { value: "transcript", label: `Transcript (${s.transcript.length})`, panel: transcript },
          ]}
        />
      )}

      <Dialog open={rubricOpen} onClose={() => setRubricOpen(false)} placement="bottom" title="Rubric" label={`Q${q.index} · ${q.topic}`}>
        {rubric}
      </Dialog>

      <Dialog
        open={confirmEnd}
        onClose={() => setConfirmEnd(false)}
        title="End the interview now?"
        footer={
          <>
            <Button onClick={() => setConfirmEnd(false)}>Keep going</Button>
            <Button variant="primary" loading={end.isPending} loadingText="Ending…" onClick={() => end.mutate()}>
              End and see report
            </Button>
          </>
        }
      >
        <p className="text-small text-ink-soft">
          Answers you've submitted are already scored. The {q.total - q.index + (s.stage === "scored" ? 0 : 1) > 1 ? "remaining questions are" : "current question is"} skipped.
        </p>
      </Dialog>

      <SourcePanel source={source} onClose={() => setSource(null)} />
    </div>
  );
}

function TopBar({
  label,
  time,
  recording,
  mode,
  onMode,
  onEnd,
  onRubric,
}: {
  label: string;
  time: string;
  recording: boolean;
  mode: Mode;
  onMode: (m: Mode) => void;
  onEnd: () => void;
  onRubric?: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-b border-rule pb-4">
      <div className="flex items-center gap-5">
        <p className="font-mono text-meta text-ink">{label}</p>
        <p className="flex items-center gap-2 font-mono text-meta tabular-nums text-ink" aria-label={`Elapsed time ${time}`}>
          {recording && <span aria-hidden="true" className="h-2 w-2 rounded-full bg-accent motion-safe:animate-pulse" />}
          <span role="timer" aria-live="off">{time}</span>
          {recording && <span className="sr-only">Recording</span>}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {onRubric && (
          <Button variant="ghost" size="sm" onClick={onRubric}>
            <ListChecks aria-hidden="true" strokeWidth={1.5} className="h-4 w-4" />
            Rubric
          </Button>
        )}
        <SegmentedControl
          name="answer-mode"
          legend="Answer mode"
          hideLegend
          size="sm"
          value={mode}
          onChange={onMode}
          options={[
            { value: "text", label: <><Keyboard aria-hidden="true" strokeWidth={1.5} className="h-3.5 w-3.5" /> Text</> },
            { value: "voice", label: <><Mic aria-hidden="true" strokeWidth={1.5} className="h-3.5 w-3.5" /> Voice</> },
          ]}
        />
        <Button variant="ghost" size="sm" onClick={onEnd}>
          End interview
        </Button>
      </div>
    </div>
  );
}

function LiveSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading the interview">
      <div className="flex justify-between border-b border-rule pb-4">
        <Skeleton className="h-5 w-56" />
        <Skeleton className="h-7 w-40" />
      </div>
      <div className="mt-10 grid gap-12 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <Skeleton className="h-3 w-20" />
          <Skeleton className="mt-4 h-8 w-full" />
          <Skeleton className="mt-2 h-8 w-2/3" />
          <Skeleton className="mt-10 h-60 w-full" />
        </div>
        <div className="hidden lg:col-span-4 lg:block">
          <Skeleton className="h-3 w-16" />
          {Array.from({ length: 5 }, (_, i) => (
            <Skeleton key={i} className="mt-3 h-6 w-full" />
          ))}
        </div>
      </div>
    </div>
  );
}
