export type Level = "junior" | "mid" | "senior" | "staff";
export type Mode = "text" | "voice";

export type User = { id: string; name: string; email: string; level?: Level | null };
/** Body of /auth/login, /auth/signup and /auth/refresh. The refresh token arrives as an httpOnly cookie. */
export type AuthResponse = { access_token: string; token_type: "bearer"; user: User };
export type ApiErrorBody = { error: { code: string; message: string } };

export type Source = { n: number; company: string; title: string; url: string; excerpt: string; published?: string };

export type RubricPoint = { point: string; covered: boolean };

export type Score = {
  correctness: number;
  depth: number;
  communication: number; // 0–5
  covered: string[];
  missing: string[];
  evidence: Source[];
  rubric: RubricPoint[];
  voice?: { wpm: number; fillers: number; duration_sec: number };
};

export type Question = {
  id: string;
  text: string;
  topic: string;
  company: string;
  isFollowup: boolean;
  index: number;
  total: number;
  /** Number of rubric points. The points themselves stay hidden until the answer is scored. */
  rubricSize: number;
};

export type TranscriptLine = { speaker: "agent" | "user"; text: string; at: string; final: boolean };

export type InterviewSession = {
  id: string;
  level: Level;
  mode: Mode;
  topics: string[];
  length: number;
  startedAt: string;
  elapsed_sec: number;
  status: "active" | "done";
  current: Question | null;
  transcript: TranscriptLine[];
};

export type StartInterviewRequest = { level: Level; topics: string[]; mode: Mode; length: number };
export type AnswerRequest = { text: string; mode: Mode; question_id?: string; duration_sec?: number; voice?: Score["voice"] };
export type AnswerResponse = { score: Score; next: { type: "followup" | "question" | "done"; question?: Question } };

export type Article = { company: string; title: string; url: string; published: string; reason?: string };
export type WeakSpot = { topic: string; score: number };

export type SessionSummary = {
  id: string;
  date: string;
  topics: string[];
  mode: Mode;
  overall: number;
  duration_sec: number;
  questions: number;
};

export type DashboardData = {
  lastSession?: { topic: string; date: string };
  unfinished?: { id: string; index: number; total: number; topic: string; pausedAt: string };
  weakSpots: WeakSpot[];
  recent: SessionSummary[];
  readNext: Article[];
};

export type ReportTurn = {
  question: Question;
  answer: string;
  score: Score;
  followup?: { question: string; answer: string; score?: Score };
};

export type ReportData = {
  id: string;
  date: string;
  topics: string[];
  mode: Mode;
  duration_sec: number;
  overall: number;
  summary: string;
  turns: ReportTurn[];
  reading: Article[];
};

export type AskEvent =
  | { type: "token"; text: string }
  | { type: "done"; answer: string; sources: Source[]; trace_id: string; refused?: boolean };

export type EvalMetric = { key: string; label: string; value: number; format: "pct" | "num"; delta: number; explain: string };
export type EvalsData = {
  run: { id: string; date: string; commit: string; questions: number } | null;
  metrics: EvalMetric[];
  ablation: { config: string; recall5: number; mrr: number; faithfulness: number }[];
  history: { run: string; date: string; faithfulness: number }[];
};
