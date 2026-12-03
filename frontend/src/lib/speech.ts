import { useCallback, useEffect, useRef, useState } from "react";

/* Minimal typings: SpeechRecognition isn't in TypeScript's DOM lib yet. */
type RecognitionResult = { isFinal: boolean; 0: { transcript: string } };
type RecognitionEvent = { resultIndex: number; results: ArrayLike<RecognitionResult> };
interface Recognition {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((e: RecognitionEvent) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
}
type RecognitionCtor = new () => Recognition;

function recognitionCtor(): RecognitionCtor | null {
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export const speechRecognitionSupported = () => !!recognitionCtor();
export const speechSynthesisSupported = () => "speechSynthesis" in window;

/* ---------- Agent speaks ---------- */

export function speak(text: string, { voiceName, rate = 1 }: { voiceName?: string; rate?: number } = {}) {
  return new Promise<void>((resolve) => {
    if (!speechSynthesisSupported()) return resolve();
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    const voice = window.speechSynthesis.getVoices().find((v) => v.name === voiceName);
    if (voice) u.voice = voice;
    u.rate = rate;
    u.onend = () => resolve();
    u.onerror = () => resolve();
    window.speechSynthesis.speak(u);
  });
}

export function stopSpeaking() {
  if (speechSynthesisSupported()) window.speechSynthesis.cancel();
}

export function useVoices() {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  useEffect(() => {
    if (!speechSynthesisSupported()) return;
    const load = () => setVoices(window.speechSynthesis.getVoices().filter((v) => v.lang.startsWith("en")));
    load();
    window.speechSynthesis.addEventListener("voiceschanged", load);
    return () => window.speechSynthesis.removeEventListener("voiceschanged", load);
  }, []);
  return voices;
}

/* ---------- User speaks ---------- */

export type MicStatus = "idle" | "listening" | "paused" | "processing" | "error";

const SILENCE_MS = 3000;

/**
 * Continuous dictation with interim results. Stops on `stop()` or after ~3s of silence
 * once something has been said.
 */
export function useDictation(lang = "en-IN") {
  const [status, setStatus] = useState<MicStatus>("idle");
  const [finalText, setFinalText] = useState("");
  const [interim, setInterim] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [duration, setDuration] = useState(0);
  const rec = useRef<Recognition | null>(null);
  const silence = useRef<number>();
  const startedAt = useRef(0);
  const spoken = useRef(0);

  const clearSilence = () => window.clearTimeout(silence.current);

  const stop = useCallback(() => {
    clearSilence();
    rec.current?.stop();
  }, []);

  const start = useCallback(() => {
    const Ctor = recognitionCtor();
    if (!Ctor) {
      setError("Voice input needs Chrome or Edge. Switch to text, or open this page in one of those.");
      setStatus("error");
      return;
    }
    setError(null);
    setInterim("");
    const r = new Ctor();
    r.continuous = true;
    r.interimResults = true;
    r.lang = lang;
    r.onresult = (e) => {
      let interimText = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        if (res.isFinal) setFinalText((t) => `${t}${t ? " " : ""}${res[0].transcript.trim()}`);
        else interimText += res[0].transcript;
      }
      setInterim(interimText);
      clearSilence();
      silence.current = window.setTimeout(() => r.stop(), SILENCE_MS);
    };
    r.onerror = (e) => {
      if (e.error === "no-speech" || e.error === "aborted") return;
      setError(
        e.error === "not-allowed" || e.error === "service-not-allowed"
          ? "Microphone access is blocked. Allow it in the address bar, or switch to text."
          : `Speech recognition stopped (${e.error}). Try again or switch to text.`,
      );
      setStatus("error");
    };
    r.onend = () => {
      clearSilence();
      spoken.current += (Date.now() - startedAt.current) / 1000;
      setDuration(spoken.current);
      setInterim("");
      setStatus((s) => (s === "error" ? s : "paused"));
    };
    rec.current = r;
    startedAt.current = Date.now();
    r.start();
    setStatus("listening");
  }, [lang]);

  const reset = useCallback(() => {
    rec.current?.abort();
    clearSilence();
    spoken.current = 0;
    setFinalText("");
    setInterim("");
    setDuration(0);
    setError(null);
    setStatus("idle");
  }, []);

  useEffect(() => () => rec.current?.abort(), []);

  return { status, setStatus, finalText, setFinalText, interim, error, duration, start, stop, reset };
}
