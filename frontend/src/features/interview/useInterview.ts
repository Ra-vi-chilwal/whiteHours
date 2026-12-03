import { create } from "zustand";
import type { AnswerResponse, InterviewSession, Mode, Question, Score, TranscriptLine } from "../../lib/types";
import { clock } from "../../lib/format";

export type Stage = "answering" | "scoring" | "scored" | "done";

type InterviewState = {
  id: string | null;
  current: Question | null;
  transcript: TranscriptLine[];
  interim: string;
  mode: Mode;
  stage: Stage;
  score: Score | null;
  next: AnswerResponse["next"] | null;
  /** Seconds elapsed when the session was loaded, plus the wall-clock time it loaded. */
  elapsedBase: number;
  loadedAt: number;
  agentSpeaking: boolean;

  load: (s: InterviewSession) => void;
  setMode: (m: Mode) => void;
  setInterim: (text: string) => void;
  setAgentSpeaking: (v: boolean) => void;
  submitting: () => void;
  scored: (answer: string, res: AnswerResponse) => void;
  failed: () => void;
  advance: () => void;
  finish: () => void;
};

export const elapsedNow = (s: Pick<InterviewState, "elapsedBase" | "loadedAt">) => s.elapsedBase + (Date.now() - s.loadedAt) / 1000;

/** Live session state: current question, transcript, mode, timer and voice status. */
export const useInterview = create<InterviewState>((set, get) => ({
  id: null,
  current: null,
  transcript: [],
  interim: "",
  mode: "text",
  stage: "answering",
  score: null,
  next: null,
  elapsedBase: 0,
  loadedAt: Date.now(),
  agentSpeaking: false,

  load: (s) =>
    set({
      id: s.id,
      current: s.current,
      transcript: s.transcript,
      interim: "",
      mode: s.mode,
      stage: s.status === "done" ? "done" : "answering",
      score: null,
      next: null,
      elapsedBase: s.elapsed_sec,
      loadedAt: Date.now(),
      agentSpeaking: false,
    }),
  setMode: (mode) => set({ mode }),
  setInterim: (interim) => set({ interim }),
  setAgentSpeaking: (agentSpeaking) => set({ agentSpeaking }),
  submitting: () => set({ stage: "scoring" }),
  failed: () => set({ stage: "answering" }),
  scored: (answer, res) =>
    set((s) => ({
      stage: "scored",
      score: res.score,
      next: res.next,
      interim: "",
      transcript: [...s.transcript, { speaker: "user", text: answer, at: clock(elapsedNow(s)), final: true }],
    })),
  advance: () => {
    const { next, transcript } = get();
    if (!next || next.type === "done" || !next.question) {
      set({ stage: "done" });
      return;
    }
    set({
      current: next.question,
      stage: "answering",
      score: null,
      next: null,
      transcript: [...transcript, { speaker: "agent", text: next.question.text, at: clock(elapsedNow(get())), final: true }],
    });
  },
  finish: () => set({ stage: "done" }),
}));
