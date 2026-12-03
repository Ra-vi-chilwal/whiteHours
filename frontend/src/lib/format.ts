const DAY = 86_400_000;

export function greeting(now = new Date()) {
  const h = now.getHours();
  if (h < 5) return "Working late";
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

export function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

export function relativeDays(iso: string, now = Date.now()) {
  const days = Math.floor((now - new Date(iso).getTime()) / DAY);
  if (days <= 0) return "today";
  if (days === 1) return "yesterday";
  if (days < 14) return `${days} days ago`;
  return formatDate(iso);
}

/** 1300 → "21m 40s"; 3720 → "1h 2m" */
export function formatDuration(sec: number) {
  const s = Math.max(0, Math.round(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  if (h) return `${h}h ${m}m`;
  if (m) return `${m}m ${String(r).padStart(2, "0")}s`;
  return `${r}s`;
}

/** 252 → "04:12" */
export function clock(sec: number) {
  const s = Math.max(0, Math.floor(sec));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

export function wordCount(text: string) {
  return text.trim() ? text.trim().split(/\s+/).length : 0;
}

const FILLERS = /\b(um+|uh+|erm|like|you know|basically|actually|sort of|kind of)\b/gi;

export function voiceStats(text: string, durationSec: number) {
  const words = wordCount(text);
  return {
    wpm: durationSec > 0 ? Math.round((words / durationSec) * 60) : 0,
    fillers: (text.match(FILLERS) ?? []).length,
    duration_sec: Math.round(durationSec),
  };
}

export function formatPct(v: number) {
  return `${(v * 100).toFixed(1)}%`;
}
