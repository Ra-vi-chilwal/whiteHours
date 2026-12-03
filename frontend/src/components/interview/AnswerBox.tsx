import { useEffect, useRef, useState } from "react";
import clsx from "clsx";
import { Button } from "../ui/Button";
import { controlClass } from "../ui/Field";
import { Kbd } from "../ui/Kbd";
import { storage } from "../../lib/storage";
import { wordCount } from "../../lib/format";

/** Text answer with word count, Ctrl/⌘+Enter to submit, and a draft autosaved per question. */
export function AnswerBox({
  questionId,
  onSubmit,
  submitting,
  disabled,
  initial,
  label = "Your answer",
  placeholder = "Start with the requirements you're assuming, then sketch the high-level design.",
}: {
  questionId: string;
  onSubmit: (text: string) => void;
  submitting: boolean;
  disabled?: boolean;
  initial?: string;
  label?: string;
  placeholder?: string;
}) {
  const key = `ipc.draft.${questionId}`;
  const [text, setText] = useState(() => initial ?? storage.get(key, ""));
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const ref = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (initial !== undefined) setText(initial);
  }, [initial]);

  // Autosave 800ms after typing stops.
  useEffect(() => {
    if (initial !== undefined) return;
    const t = window.setTimeout(() => {
      if (text) {
        storage.set(key, text);
        setSavedAt(new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }));
      }
    }, 800);
    return () => window.clearTimeout(t);
  }, [text, key, initial]);

  const submit = () => {
    if (!text.trim() || submitting) return;
    storage.remove(key);
    onSubmit(text.trim());
  };

  const words = wordCount(text);

  return (
    <div>
      <label htmlFor={`answer-${questionId}`} className="label-mono">
        {label}
      </label>
      <textarea
        id={`answer-${questionId}`}
        ref={ref}
        value={text}
        disabled={disabled || submitting}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
            e.preventDefault();
            submit();
          }
        }}
        placeholder={placeholder}
        aria-describedby={`answer-${questionId}-meta`}
        className={clsx(controlClass, "mt-2 min-h-[240px] border-rule py-3 text-body leading-[1.65]")}
      />
      <div id={`answer-${questionId}-meta`} className="mt-2 flex flex-wrap items-center justify-between gap-3 text-meta text-ink-faint-text">
        <span className="font-mono text-[12px]">
          {words} {words === 1 ? "word" : "words"}
          {savedAt && initial === undefined && <span> · draft saved {savedAt}</span>}
        </span>
        <span>
          <Kbd>Ctrl</Kbd> + <Kbd>Enter</Kbd> to submit
        </span>
      </div>
      <div className="mt-5 flex flex-wrap justify-end gap-3">
        {initial === undefined && (
          <Button
            disabled={!text || submitting}
            onClick={() => {
              storage.set(key, text);
              setSavedAt(new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }));
            }}
          >
            Save draft
          </Button>
        )}
        <Button variant="primary" onClick={submit} disabled={!text.trim()} loading={submitting} loadingText="Scoring…">
          Submit answer
        </Button>
      </div>
    </div>
  );
}
