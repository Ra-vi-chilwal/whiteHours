import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Keyboard, Mic } from "lucide-react";
import clsx from "clsx";
import { PageHeader } from "../../components/layout/PageHeader";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { SectionLabel } from "../../components/ui/SectionLabel";
import { SegmentedControl } from "../../components/ui/SegmentedControl";
import { Chip } from "../../components/ui/Tag";
import { Waveform } from "../../components/interview/Waveform";
import { api, ApiError } from "../../lib/api";
import { speechRecognitionSupported, useDictation } from "../../lib/speech";
import type { Level, Mode, Question, StartInterviewRequest } from "../../lib/types";
import { TOPICS } from "../../mocks/fixtures/bank";
import { FormError } from "../auth/AuthPieces";
import { useAuth } from "../auth/useAuth";
import { useSettings } from "../settings/useSettings";

const LENGTHS = [3, 4, 5] as const;
const MAX_TOPICS = 3;

export function SetupPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const userLevel = useAuth((s) => s.user?.level);
  const defaultLength = useSettings((s) => s.defaultLength);

  const preset = params.get("topic");
  const [level, setLevel] = useState<Exclude<Level, "staff">>(userLevel === "junior" || userLevel === "mid" ? userLevel : "senior");
  const [topics, setTopics] = useState<string[]>(preset && (TOPICS as readonly string[]).includes(preset) ? [preset] : []);
  const [mode, setMode] = useState<Mode>("text");
  const [length, setLength] = useState<number>(LENGTHS.includes(defaultLength as 3) ? defaultLength : 4);
  const [error, setError] = useState<string | null>(null);

  const qc = useQueryClient();
  const start = useMutation({
    mutationFn: (body: StartInterviewRequest) => api<{ session_id: string; question: Question }>("/interview/start", { method: "POST", body }),
    onSuccess: ({ session_id }) => {
      qc.invalidateQueries({ queryKey: ["dashboard"] }); // it shows the unfinished interview
      navigate(`/interview/${session_id}`);
    },
    onError: (e) => setError(e instanceof ApiError ? e.message : "Couldn't start the interview. Try again."),
  });

  const toggleTopic = (t: string) => setTopics((cur) => (cur.includes(t) ? cur.filter((x) => x !== t) : cur.length < MAX_TOPICS ? [...cur, t] : cur));

  return (
    <div>
      <PageHeader label="Interview" title="Set up a mock interview">
        Four choices. You can switch between text and voice during the interview too.
      </PageHeader>

      <div className="grid gap-12 lg:grid-cols-12 lg:gap-16">
        <div className="grid gap-10 lg:col-span-7">
          <section>
            <SegmentedControl
              name="level"
              legend="01 — Level"
              value={level}
              onChange={setLevel}
              options={[
                { value: "junior", label: "Junior" },
                { value: "mid", label: "Mid" },
                { value: "senior", label: "Senior" },
              ]}
            />
            <p className="mt-2 text-meta text-ink-faint-text">Sets how hard the follow-ups push. Senior expects numbers and failure modes unprompted.</p>
          </section>

          <section aria-labelledby="topics-label">
            <SectionLabel index={2} id="topics-label">
              Topics
            </SectionLabel>
            <div role="group" aria-labelledby="topics-label" className="mt-2 flex flex-wrap gap-2">
              <Chip selected={topics.length === 0} onClick={() => setTopics([])}>
                Surprise me
              </Chip>
              {TOPICS.map((t) => (
                <Chip key={t} selected={topics.includes(t)} onClick={() => toggleTopic(t)} disabled={!topics.includes(t) && topics.length >= MAX_TOPICS}>
                  {t}
                </Chip>
              ))}
            </div>
            <p className="mt-2 text-meta text-ink-faint-text" aria-live="polite">
              {topics.length === 0 ? "We'll pick from all topics, weighted toward your weak spots." : `${topics.length} of ${MAX_TOPICS} picked.`}
            </p>
          </section>

          <fieldset>
            <legend className="label-mono mb-2">
              <span className="text-ink">03</span> — Mode
            </legend>
            <div className="grid gap-3 sm:grid-cols-2">
              <ModeOption value="text" current={mode} onChange={setMode} icon={<Keyboard aria-hidden="true" strokeWidth={1.5} className="h-5 w-5" />} title="Text" line="Type your answers." />
              <ModeOption value="voice" current={mode} onChange={setMode} icon={<Mic aria-hidden="true" strokeWidth={1.5} className="h-5 w-5" />} title="Voice" line="Speak your answers — like a real call." />
            </div>
            {mode === "voice" && <MicCheck />}
          </fieldset>

          <section>
            <SegmentedControl
              name="length"
              legend="04 — Length"
              value={String(length)}
              onChange={(v) => setLength(Number(v))}
              options={LENGTHS.map((n) => ({
                value: String(n),
                label: (
                  <>
                    {n} questions <span className="font-mono text-[11px] text-ink-faint-text">~{n * 5} min</span>
                  </>
                ),
              }))}
            />
          </section>
        </div>

        <aside className="lg:col-span-5">
          <Card className="p-6 lg:sticky lg:top-8">
            <p className="label-mono">This session</p>
            <dl className="mt-4 divide-y divide-rule border-y border-rule text-small">
              {[
                ["Level", level[0].toUpperCase() + level.slice(1)],
                ["Topics", topics.length ? topics.join(", ") : "Surprise me"],
                ["Mode", mode === "text" ? "Text" : "Voice"],
                ["Questions", `${length}, each with one follow-up`],
                ["Time", `About ${length * 5} minutes`],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-6 py-2.5">
                  <dt className="text-ink-soft">{k}</dt>
                  <dd className="text-right">{v}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-6 grid gap-3">
              <FormError message={error} />
              <Button
                variant="primary"
                className="w-full"
                loading={start.isPending}
                loadingText="Picking questions…"
                onClick={() => {
                  setError(null);
                  start.mutate({ level, topics, mode, length });
                }}
              >
                Start interview
              </Button>
            </div>
            <p className="mt-4 text-meta text-ink-faint-text">The timer starts when the first question appears. You can pause by leaving the page.</p>
          </Card>
        </aside>
      </div>
    </div>
  );
}

function ModeOption({ value, current, onChange, icon, title, line }: { value: Mode; current: Mode; onChange: (m: Mode) => void; icon: React.ReactNode; title: string; line: string }) {
  const checked = value === current;
  return (
    <label
      className={clsx(
        "flex cursor-pointer select-none gap-4 rounded-card border p-4 transition-[box-shadow,transform,border-color] duration-150",
        "has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ink",
        checked ? "translate-y-px border-accent/50 bg-accent-soft/40 shadow-pressed" : "skeu-card hover:-translate-y-px",
      )}
    >
      <input type="radio" name="mode" value={value} checked={checked} onChange={() => onChange(value)} className="sr-only" />
      <span className={checked ? "text-ink" : "text-ink-soft"}>{icon}</span>
      <span>
        <span className="block font-medium">{title}</span>
        <span className="block text-meta text-ink-soft">{line}</span>
      </span>
    </label>
  );
}

function MicCheck() {
  const d = useDictation();
  const listening = d.status === "listening";
  const heard = `${d.finalText} ${d.interim}`.trim();

  if (!speechRecognitionSupported()) {
    return (
      <p className="skeu-well mt-4 rounded border border-rule px-4 py-3 text-meta text-ink-soft">
        This browser can't transcribe speech. Voice mode works in Chrome and Edge; here you can still answer in text.
      </p>
    );
  }

  return (
    <div className="skeu-card mt-4 rounded-card p-4">
      <p className="label-mono">Mic check</p>
      <p className="mt-2 text-small">Say “testing” — we'll show what we heard.</p>
      <div className="mt-3 flex items-center gap-3">
        <Button size="sm" variant={listening ? "secondary" : "secondary"} onClick={() => (listening ? d.stop() : (d.reset(), d.start()))} aria-pressed={listening}>
          {listening ? "Stop" : d.status === "paused" ? "Test again" : "Test microphone"}
        </Button>
        {listening && <span className="font-mono text-meta text-accent">● listening</span>}
      </div>
      <Waveform active={listening} className="mt-3" />
      <p className="mt-3 min-h-[1.5em] text-meta" aria-live="polite">
        {d.error ? (
          <span className="text-weak">{d.error}</span>
        ) : heard ? (
          <>
            <span className="text-ink-soft">Heard: </span>
            <span className="text-ink">{d.finalText}</span> <span className="text-ink-faint-text">{d.interim}</span>
          </>
        ) : (
          <span className="text-ink-faint-text">Nothing yet.</span>
        )}
      </p>
    </div>
  );
}
