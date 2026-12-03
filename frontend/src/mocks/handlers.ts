import { delay, http, HttpResponse } from "msw";
import type {
  AnswerRequest,
  AnswerResponse,
  InterviewSession,
  Level,
  Mode,
  Question,
  ReportData,
  ReportTurn,
  Score,
  StartInterviewRequest,
  TranscriptLine,
  User,
} from "../lib/types";
import { clock } from "../lib/format";
import { useAuth } from "../features/auth/useAuth";
import { BANK, bankFor, TOPICS, type BankEntry } from "./fixtures/bank";
import { DASHBOARD, EMPTY_DASHBOARD, EVALS, HISTORY, REPORT } from "./fixtures/sessions";
import { DEMO_PASSWORD, OUTAGE_DOMAIN, TAKEN_EMAIL, users } from "./fixtures/users";

const API = import.meta.env.VITE_API_URL ?? "http://localhost:8000";

const fail = (status: number, code: string, message: string) => HttpResponse.json({ error: { code, message } }, { status });

const outage = () => fail(503, "unavailable", "Sign-in is down for a few minutes. Nothing you've saved is affected.");

/* ---------- Preview states: ?state=loading | empty | error on any page ---------- */

type Preview = "live" | "loading" | "empty" | "error";
const preview = (): Preview => {
  const v = new URLSearchParams(window.location.search).get("state");
  return v === "loading" || v === "empty" || v === "error" ? v : "live";
};

/** Returns a response for loading/error previews, or null to carry on. */
async function gate(path: string) {
  const p = preview();
  if (p === "loading") await delay("infinite");
  if (p === "error") {
    await delay(500);
    return fail(503, "unavailable", `GET ${path} returned 503 after 3 retries. Your saved work is unaffected.`);
  }
  await delay(450);
  return null;
}

/* ---------- Tiny interview engine, persisted in sessionStorage ---------- */

type EngineSession = {
  id: string;
  level: Level;
  mode: Mode;
  topics: string[];
  plan: string[];
  startedAt: number;
  qIndex: number;
  phase: "main" | "followup" | "done";
  transcript: TranscriptLine[];
  turns: ReportTurn[];
};

const STORE_KEY = "ipc.mock.sessions";
const loadAll = (): Record<string, EngineSession> => {
  try {
    return JSON.parse(sessionStorage.getItem(STORE_KEY) ?? "{}");
  } catch {
    return {};
  }
};
const saveAll = (all: Record<string, EngineSession>) => {
  try {
    sessionStorage.setItem(STORE_KEY, JSON.stringify(all));
  } catch {
    /* ignore */
  }
};
const sessions = loadAll();
const persist = () => saveAll(sessions);

function elapsed(s: EngineSession) {
  return (Date.now() - s.startedAt) / 1000;
}

function toQuestion(s: EngineSession): Question | null {
  if (s.phase === "done") return null;
  const entry = bankFor(s.plan[s.qIndex]);
  const isFollowup = s.phase === "followup";
  return {
    id: `${s.id}-${s.qIndex}-${s.phase}`,
    text: isFollowup ? entry.followup.text : entry.text,
    topic: entry.topic,
    company: entry.company,
    isFollowup,
    index: s.qIndex + 1,
    total: s.plan.length,
    rubricSize: (isFollowup ? entry.followup.rubric : entry.rubric).length,
  };
}

function toSession(s: EngineSession): InterviewSession {
  return {
    id: s.id,
    level: s.level,
    mode: s.mode,
    topics: s.topics,
    length: s.plan.length,
    startedAt: new Date(s.startedAt).toISOString(),
    elapsed_sec: Math.round(elapsed(s)),
    status: s.phase === "done" ? "done" : "active",
    current: toQuestion(s),
    transcript: s.transcript,
  };
}

function agentLine(s: EngineSession, text: string): TranscriptLine {
  return { speaker: "agent", text, at: clock(elapsed(s)), final: true };
}

function createSession(req: StartInterviewRequest, id = `s_${Math.random().toString(16).slice(2, 6)}`): EngineSession {
  const pool = req.topics.length ? req.topics : [...TOPICS].sort(() => Math.random() - 0.5);
  const plan = Array.from({ length: req.length }, (_, i) => pool[i % pool.length]);
  const s: EngineSession = {
    id,
    level: req.level,
    mode: req.mode,
    topics: [...new Set(plan)],
    plan,
    startedAt: Date.now(),
    qIndex: 0,
    phase: "main",
    transcript: [],
    turns: [],
  };
  s.transcript.push(agentLine(s, bankFor(plan[0]).text));
  return s;
}

/** The "resume unfinished interview" session on the dashboard. */
function seedDemo() {
  if (sessions.s_demo) return;
  const s = createSession({ level: "senior", topics: ["Caching", "Rate limiting", "Message storage", "Idempotency"], mode: "text", length: 4 }, "s_demo");
  s.plan = ["Caching", "Rate limiting", "Message storage", "Idempotency"];
  s.topics = s.plan;
  s.startedAt = Date.now() - 14 * 60 * 1000;
  s.qIndex = 2;
  s.transcript = [
    { speaker: "agent", text: bankFor("Caching").text, at: "00:04", final: true },
    { speaker: "user", text: "Regional memcached replicas, write-through on profile change, TTL of 6 hours as a backstop…", at: "01:10", final: true },
    { speaker: "agent", text: bankFor("Rate limiting").text, at: "06:32", final: true },
    { speaker: "user", text: "Token bucket per key in Redis, enforced at the API gateway, 429 with Retry-After…", at: "07:15", final: true },
    { speaker: "agent", text: bankFor("Message storage").text, at: "13:48", final: true },
  ];
  sessions.s_demo = s;
  persist();
}

function scoreAnswer(entry: BankEntry, isFollowup: boolean, body: AnswerRequest): Score {
  const spec = isFollowup ? entry.followup.rubric : entry.rubric;
  const text = body.text.toLowerCase();
  const rubric = spec.map((r) => ({ point: r.point, covered: r.keys.some((k) => text.includes(k)) }));
  const covered = rubric.filter((r) => r.covered).map((r) => r.point);
  const words = body.text.trim().split(/\s+/).filter(Boolean).length;
  return {
    correctness: Math.max(1, Math.round((covered.length / spec.length) * 5)),
    depth: words > 140 ? 4 : words > 70 ? 3 : words > 25 ? 2 : 1,
    communication: /\n|first|then|because|trade-?off/i.test(body.text) ? 4 : 3,
    covered,
    missing: rubric.filter((r) => !r.covered).map((r) => r.point),
    evidence: [{ n: 1, ...entry.source }],
    rubric,
    voice: body.mode === "voice" ? body.voice : undefined,
  };
}

function overallOf(turns: ReportTurn[]) {
  if (!turns.length) return 0;
  const avg = turns.reduce((sum, t) => sum + (t.score.correctness + t.score.depth + t.score.communication) / 3, 0) / turns.length;
  return Math.round(avg * 10) / 10;
}

function reportFrom(s: EngineSession): ReportData {
  const missed = s.turns.flatMap((t) => t.score.missing);
  return {
    id: s.id,
    date: new Date(s.startedAt).toISOString(),
    topics: s.topics,
    mode: s.mode,
    duration_sec: Math.round(elapsed(s)),
    overall: overallOf(s.turns),
    summary: s.turns.length
      ? `You answered ${s.turns.length} of ${s.plan.length} questions. ${
          missed.length
            ? `The points you missed most were about ${missed.slice(0, 2).map((m) => m.toLowerCase()).join(" and ")}. Bring those up before you're asked next time.`
            : "You covered every rubric point. Next time, try a harder level."
        }`
      : "",
    turns: s.turns,
    reading: [...new Set(s.topics)].map((t) => {
      const e = bankFor(t);
      return { company: e.company, title: e.source.title, url: e.source.url, published: e.source.published ?? "", reason: `Background for the ${t.toLowerCase()} question.` };
    }),
  };
}

const userFrom = (request: Request): User | undefined => {
  const auth = request.headers.get("Authorization");
  if (!auth) return undefined;
  const id = auth.replace("Bearer mock.", "");
  // A real JWT (auth is live, this endpoint isn't yet): act as the signed-in user.
  return users.find((u) => u.id === id) ?? useAuth.getState().user ?? undefined;
};

const MOCK_COOKIE = "ipc_mock_refresh";

/** Same shape as the backend's TokenOut, plus a stand-in for the refresh cookie. */
const session = (user: User, status = 200) =>
  HttpResponse.json(
    { access_token: `mock.${user.id}`, token_type: "bearer", user },
    { status, headers: { "Set-Cookie": `${MOCK_COOKIE}=${user.id}; Path=/; SameSite=Lax` } },
  );

/* ---------- Handlers ---------- */

export const handlers = [
  http.post(`${API}/auth/login`, async ({ request }) => {
    await delay(900);
    const { email, password } = (await request.json()) as { email: string; password: string };
    const normalised = email.trim().toLowerCase();
    if (normalised.endsWith(OUTAGE_DOMAIN)) return outage();
    const user = users.find((u) => u.email === normalised);
    if (!user || password !== DEMO_PASSWORD) return fail(401, "invalid_credentials", "Email or password is incorrect.");
    return session(user);
  }),

  http.post(`${API}/auth/signup`, async ({ request }) => {
    await delay(1100);
    const body = (await request.json()) as { name: string; email: string; password: string; level?: Level };
    const email = body.email.trim().toLowerCase();
    if (email.endsWith(OUTAGE_DOMAIN)) return outage();
    if (email === TAKEN_EMAIL || users.some((u) => u.email === email)) {
      return fail(409, "email_taken", "An account with this email already exists.");
    }
    const user: User = { id: `u_${Math.random().toString(16).slice(2, 6)}`, name: body.name.trim(), email, level: body.level };
    users.push(user);
    return session(user, 201);
  }),

  // Mirrors the backend: the refresh "cookie" is readable here because MSW can't fake httpOnly.
  http.post(`${API}/auth/refresh`, async ({ cookies }) => {
    await delay(200);
    const user = users.find((u) => u.id === cookies[MOCK_COOKIE]);
    return user ? session(user) : fail(401, "invalid_refresh_token", "Session expired. Please log in again.");
  }),

  http.post(`${API}/auth/logout`, async () => {
    await delay(200);
    return new HttpResponse(null, { status: 204, headers: { "Set-Cookie": `${MOCK_COOKIE}=; Path=/; Max-Age=0` } });
  }),

  http.get(`${API}/auth/me`, async ({ request }) => {
    await delay(250);
    const user = userFrom(request);
    return user ? HttpResponse.json(user) : fail(401, "not_authenticated", "Not authenticated.");
  }),

  http.put(`${API}/me`, async ({ request }) => {
    await delay(600);
    const user = userFrom(request);
    if (!user) return fail(401, "not_authenticated", "Not authenticated.");
    Object.assign(user, (await request.json()) as Partial<User>);
    return HttpResponse.json(user);
  }),

  http.delete(`${API}/me`, async () => {
    await delay(800);
    return new HttpResponse(null, { status: 204 });
  }),

  http.get(`${API}/dashboard`, async () => {
    const blocked = await gate("/dashboard");
    if (blocked) return blocked;
    return HttpResponse.json(preview() === "empty" ? EMPTY_DASHBOARD : DASHBOARD);
  }),

  http.post(`${API}/ask`, async ({ request }) => {
    const p = preview();
    if (p === "error") {
      await delay(600);
      return fail(503, "unavailable", "The search index is rebuilding. Try again in a minute.");
    }
    const { question, company } = (await request.json()) as { question: string; company?: string };
    const q = question.toLowerCase();
    const match = BANK.find((b) => (!company || b.company === company) && b.ask.keywords.some((k) => q.includes(k)));

    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        const send = (obj: unknown) => controller.enqueue(encoder.encode(`${JSON.stringify(obj)}\n`));
        await delay(p === "loading" ? "infinite" : 700);
        const traceId = Math.random().toString(16).slice(2, 10);
        if (!match || p === "empty") {
          send({ type: "done", answer: "", sources: [], trace_id: traceId, refused: true });
          controller.close();
          return;
        }
        for (const word of match.ask.answer.split(/(?<= )/)) {
          send({ type: "token", text: word });
          await delay(28);
        }
        send({
          type: "done",
          answer: match.ask.answer,
          sources: [{ n: 1, ...match.source }, { n: 2, ...match.ask.extra }],
          trace_id: traceId,
        });
        controller.close();
      },
    });
    return new HttpResponse(stream, { headers: { "Content-Type": "application/x-ndjson" } });
  }),

  http.post(`${API}/feedback`, async () => {
    await delay(300);
    return HttpResponse.json({ ok: true });
  }),

  http.post(`${API}/interview/start`, async ({ request }) => {
    await delay(900);
    if (preview() === "error") return fail(503, "unavailable", "Couldn't start the interview. The question service didn't answer.");
    const body = (await request.json()) as StartInterviewRequest;
    const s = createSession(body);
    sessions[s.id] = s;
    persist();
    return HttpResponse.json({ session_id: s.id, question: toQuestion(s) });
  }),

  http.get(`${API}/interview/:id`, async ({ params }) => {
    seedDemo();
    const blocked = await gate(`/interview/${params.id}`);
    if (blocked) return blocked;
    const s = sessions[params.id as string];
    return s ? HttpResponse.json(toSession(s)) : fail(404, "not_found", "This interview doesn't exist, or it was started in another browser.");
  }),

  http.post(`${API}/interview/:id/answer`, async ({ params, request }) => {
    await delay(1400);
    const s = sessions[params.id as string];
    if (!s || s.phase === "done") return fail(404, "not_found", "This interview has already ended.");
    const body = (await request.json()) as AnswerRequest;
    const entry = bankFor(s.plan[s.qIndex]);
    const isFollowup = s.phase === "followup";
    const score = scoreAnswer(entry, isFollowup, body);

    s.transcript.push({ speaker: "user", text: body.text, at: clock(elapsed(s)), final: true });

    if (!isFollowup) {
      s.turns.push({ question: toQuestion(s)!, answer: body.text, score });
      s.phase = "followup";
    } else {
      const turn = s.turns[s.turns.length - 1];
      turn.followup = { question: entry.followup.text, answer: body.text, score };
      if (s.qIndex + 1 >= s.plan.length) s.phase = "done";
      else {
        s.qIndex += 1;
        s.phase = "main";
      }
    }

    const nextQ = toQuestion(s);
    if (nextQ) s.transcript.push(agentLine(s, nextQ.text));
    persist();

    const res: AnswerResponse = {
      score,
      next: !nextQ ? { type: "done" } : { type: nextQ.isFollowup ? "followup" : "question", question: nextQ },
    };
    return HttpResponse.json(res);
  }),

  http.post(`${API}/interview/:id/end`, async ({ params }) => {
    await delay(500);
    const s = sessions[params.id as string];
    if (s) {
      s.phase = "done";
      persist();
    }
    return HttpResponse.json({ ok: true });
  }),

  http.get(`${API}/interview/:id/report`, async ({ params }) => {
    const id = params.id as string;
    const blocked = await gate(`/interview/${id}/report`);
    if (blocked) return blocked;
    const s = sessions[id];
    if (s) return HttpResponse.json(reportFrom(s));
    const summary = HISTORY.find((h) => h.id === id);
    if (!summary) return fail(404, "not_found", "There's no report for this interview.");
    const report: ReportData =
      preview() === "empty"
        ? { ...REPORT, id, turns: [], summary: "", reading: [] }
        : { ...REPORT, id, date: summary.date, topics: summary.topics, mode: summary.mode, duration_sec: summary.duration_sec, overall: summary.overall };
    return HttpResponse.json(report);
  }),

  http.get(`${API}/interviews`, async () => {
    const blocked = await gate("/interviews");
    if (blocked) return blocked;
    if (preview() === "empty") return HttpResponse.json([]);
    const live = Object.values(sessions)
      .filter((s) => s.phase === "done" && s.turns.length)
      .map((s) => ({ id: s.id, date: new Date(s.startedAt).toISOString(), topics: s.topics, mode: s.mode, overall: overallOf(s.turns), duration_sec: Math.round(elapsed(s)), questions: s.plan.length }));
    return HttpResponse.json([...live, ...HISTORY]);
  }),

  http.get(`${API}/evals/latest`, async () => {
    const blocked = await gate("/evals/latest");
    if (blocked) return blocked;
    return HttpResponse.json(preview() === "empty" ? { run: null, metrics: [], ablation: [], history: [] } : EVALS);
  }),
];
