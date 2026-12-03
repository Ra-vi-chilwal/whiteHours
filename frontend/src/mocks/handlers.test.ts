// @vitest-environment node
// Node, not jsdom: jsdom's AbortSignal is rejected by Node 18's built-in fetch.
// The handlers only read window.location (for ?state= previews), so a stub is enough.
import { afterAll, beforeAll, expect, it } from "vitest";
import { setupServer } from "msw/node";

(globalThis as unknown as { window: unknown }).window ??= { location: new URL("http://localhost/") };

const { handlers } = await import("./handlers");
const API: string = import.meta.env.VITE_API_URL ?? "http://localhost:8000";
const server = setupServer(...handlers);
beforeAll(() => server.listen());
afterAll(() => server.close());

const post = (path: string, body: unknown) =>
  fetch(`${API}${path}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).then((r) => r.json());

it("runs a full interview: question → follow-up → next → done → report", async () => {
  const start = await post("/interview/start", { level: "senior", topics: ["Rate limiting"], mode: "text", length: 2 });
  const id = start.session_id;
  expect(start.question.text).toMatch(/100 requests per second/);

  const a1 = await post(`/interview/${id}/answer`, { text: "Token bucket in Redis at the gateway, return 429 with Retry-After.", mode: "text" });
  expect(a1.score.covered.length).toBeGreaterThanOrEqual(4);
  expect(a1.next.type).toBe("followup");

  const a2 = await post(`/interview/${id}/answer`, { text: "Fail open with a local in-memory limit and alert.", mode: "text" });
  expect(a2.next.type).toBe("question");

  await post(`/interview/${id}/answer`, { text: "Same again", mode: "text" });
  const a4 = await post(`/interview/${id}/answer`, { text: "Done", mode: "text" });
  expect(a4.next.type).toBe("done");

  const report = await fetch(`${API}/interview/${id}/report`).then((r) => r.json());
  expect(report.turns).toHaveLength(2);
  expect(report.overall).toBeGreaterThan(0);
}, 30000);

it("streams an /ask answer and refuses off-topic questions", async () => {
  const text = await fetch(`${API}/ask`, { method: "POST", body: JSON.stringify({ question: "How does Discord store messages?" }) }).then((r) => r.text());
  const events = text.trim().split("\n").map((l) => JSON.parse(l));
  expect(events.at(-1).type).toBe("done");
  expect(events.at(-1).sources).toHaveLength(2);

  const off = await fetch(`${API}/ask`, { method: "POST", body: JSON.stringify({ question: "What is the best pizza?" }) }).then((r) => r.text());
  expect(JSON.parse(off.trim()).refused).toBe(true);
}, 30000);
