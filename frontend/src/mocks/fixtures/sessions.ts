import type { Article, DashboardData, EvalsData, ReportData, SessionSummary } from "../../lib/types";

const daysAgo = (d: number, h = 19) => {
  const date = new Date();
  date.setDate(date.getDate() - d);
  date.setHours(h, 12, 0, 0);
  return date.toISOString();
};

export const HISTORY: SessionSummary[] = [
  { id: "s_8c21", date: daysAgo(3), topics: ["Caching", "Geo-sharding"], mode: "voice", overall: 3.4, duration_sec: 1312, questions: 4 },
  { id: "s_7b90", date: daysAgo(6), topics: ["Rate limiting"], mode: "text", overall: 3.9, duration_sec: 1104, questions: 3 },
  { id: "s_6a14", date: daysAgo(9, 8), topics: ["Message storage", "Caching"], mode: "text", overall: 2.7, duration_sec: 1585, questions: 4 },
  { id: "s_5f02", date: daysAgo(15), topics: ["Idempotency"], mode: "voice", overall: 3.1, duration_sec: 962, questions: 3 },
  { id: "s_4e77", date: daysAgo(22, 21), topics: ["Geo-sharding", "Rate limiting", "Caching"], mode: "text", overall: 2.4, duration_sec: 1740, questions: 5 },
  { id: "s_3d50", date: daysAgo(30, 10), topics: ["Message storage"], mode: "text", overall: 2.9, duration_sec: 1220, questions: 4 },
];

export const READ_NEXT: Article[] = [
  {
    company: "Discord",
    title: "How Discord stores trillions of messages",
    url: "https://discord.com/blog/how-discord-stores-trillions-of-messages",
    published: "2023-03-06",
    reason: "You missed hot-partition handling in Q3.",
  },
  {
    company: "Uber",
    title: "H3: Uber's hexagonal hierarchical spatial index",
    url: "https://www.uber.com/blog/h3/",
    published: "2018-06-27",
    reason: "Your geo answer used a square grid; this explains why hexagons.",
  },
  {
    company: "Netflix",
    title: "Caching for a global Netflix",
    url: "https://netflixtechblog.com/caching-for-a-global-netflix-7bcc457012f1",
    published: "2016-03-01",
    reason: "Cold-cache failover came up twice and scored 2/5 both times.",
  },
];

export const DASHBOARD: DashboardData = {
  lastSession: { topic: "Caching", date: daysAgo(3) },
  unfinished: { id: "s_demo", index: 3, total: 4, topic: "Message storage", pausedAt: daysAgo(1, 22) },
  weakSpots: [
    { topic: "Geo-sharding", score: 2.1 },
    { topic: "Message storage", score: 2.6 },
    { topic: "Caching", score: 2.8 },
    { topic: "Idempotency", score: 3.3 },
  ],
  recent: HISTORY.slice(0, 4),
  readNext: READ_NEXT,
};

export const EMPTY_DASHBOARD: DashboardData = { weakSpots: [], recent: [], readNext: [] };

export const REPORT: Omit<ReportData, "id"> = {
  date: daysAgo(3),
  topics: ["Caching", "Geo-sharding"],
  mode: "voice",
  duration_sec: 1312,
  overall: 3.4,
  summary:
    "You open well: requirements first, numbers early, and a clear high-level diagram within five minutes. The gap is what happens when things fail. In both questions you designed the happy path in detail and then needed a follow-up to think about a cold cache or an overloaded shard. Next time, spend two minutes on failure modes before you are asked.",
  turns: [
    {
      question: { id: "q1", text: "Netflix builds a personalised home page for 230M members. Design the cache in front of the personalisation service.", topic: "Caching", company: "Netflix", isFollowup: false, index: 1, total: 2, rubricSize: 5 },
      answer:
        "Start with reads: roughly 230M members, maybe 40M daily actives opening the home page twice a day, so around 1,000 reads per second on average and 10x at peak. I'd put a replicated memcached cluster in each region, keyed by profile id, holding the rendered rows. Writes go through on profile changes and I'd set a 6-hour TTL as a backstop. For hot keys like the default row for new members I'd keep a small in-process cache.",
      score: {
        correctness: 4, depth: 3, communication: 4,
        covered: ["Puts a replicated cache in each region", "Picks a write strategy (write-through, write-behind, TTL)", "Sizes the working set with a number", "Handles hot keys"],
        missing: ["Plans for a cold cache after failover"],
        evidence: [{ n: 1, company: "Netflix", title: "Caching for a global Netflix", url: "https://netflixtechblog.com/caching-for-a-global-netflix-7bcc457012f1", excerpt: "When we fail over, the cache in the target region is already warm.", published: "2016-03-01" }],
        rubric: [
          { point: "Puts a replicated cache in each region", covered: true },
          { point: "Picks a write strategy (write-through, write-behind, TTL)", covered: true },
          { point: "Sizes the working set with a number", covered: true },
          { point: "Handles hot keys", covered: true },
          { point: "Plans for a cold cache after failover", covered: false },
        ],
        voice: { wpm: 142, fillers: 6, duration_sec: 108 },
      },
      followup: {
        question: "A region comes back after failover with an empty cache. How do you avoid a thundering herd on the service?",
        answer: "I'd rate-limit the misses going to the service and let the cache fill up over time. Maybe add a lock per key so only one request rebuilds it.",
      },
    },
    {
      question: { id: "q2", text: "Uber has 2 seconds to find drivers near a rider. Design the index that finds them.", topic: "Geo-sharding", company: "Uber", isFollowup: false, index: 2, total: 2, rubricSize: 5 },
      answer:
        "Drivers send their location every 4 seconds. I'd split the map into a grid of squares, around 1 km each, and store driver ids per square in Redis. To find nearby drivers I'd look up the rider's square and the eight around it, then sort by distance.",
      score: {
        correctness: 3, depth: 2, communication: 3,
        covered: ["Chooses a spatial index (H3, geohash, S2)", "States the location update rate", "Searches neighbouring cells (k-ring)"],
        missing: ["Shards by cell, not by user", "Handles dense cells like airports"],
        evidence: [{ n: 1, company: "Uber", title: "H3: Uber's hexagonal hierarchical spatial index", url: "https://www.uber.com/blog/h3/", excerpt: "Hexagons have only one distance between a hexagon centrepoint and its neighbours.", published: "2018-06-27" }],
        rubric: [
          { point: "Chooses a spatial index (H3, geohash, S2)", covered: true },
          { point: "Shards by cell, not by user", covered: false },
          { point: "States the location update rate", covered: true },
          { point: "Searches neighbouring cells (k-ring)", covered: true },
          { point: "Handles dense cells like airports", covered: false },
        ],
        voice: { wpm: 128, fillers: 9, duration_sec: 84 },
      },
      followup: {
        question: "Airport cells get 40x the traffic of their neighbours. What breaks first?",
        answer: "The Redis key for that square gets hot. I'd split the square into smaller ones near airports.",
      },
    },
  ],
  reading: READ_NEXT,
};

export const EVALS: EvalsData = {
  run: { id: "run_0142", date: daysAgo(1, 4), commit: "3f9a2c1", questions: 180 },
  metrics: [
    { key: "recall5", label: "Recall@5", value: 0.874, format: "pct", delta: 0.021, explain: "How often the right article is in the top 5 results we hand to the model." },
    { key: "mrr", label: "MRR", value: 0.712, format: "num", delta: 0.034, explain: "How high the first right article ranks, on average. 1.0 means always first." },
    { key: "faith", label: "Faithfulness", value: 0.931, format: "pct", delta: 0.008, explain: "Share of answer sentences that are supported by a cited excerpt." },
    { key: "refusal", label: "Refusal rate", value: 0.064, format: "pct", delta: -0.012, explain: "Share of questions where the app said it couldn't find an answer. Lower is not always better." },
    { key: "scorer", label: "Scorer error", value: 0.41, format: "num", delta: -0.05, explain: "Average gap between our rubric score and a human reviewer's, on a 0–5 scale." },
  ],
  ablation: [
    { config: "Vector only", recall5: 0.742, mrr: 0.583, faithfulness: 0.887 },
    { config: "Hybrid (BM25 + vector)", recall5: 0.836, mrr: 0.661, faithfulness: 0.912 },
    { config: "Hybrid + rerank", recall5: 0.874, mrr: 0.712, faithfulness: 0.931 },
  ],
  history: [
    { run: "run_0131", date: daysAgo(40), faithfulness: 0.861 },
    { run: "run_0134", date: daysAgo(33), faithfulness: 0.874 },
    { run: "run_0136", date: daysAgo(26), faithfulness: 0.869 },
    { run: "run_0138", date: daysAgo(19), faithfulness: 0.902 },
    { run: "run_0140", date: daysAgo(12), faithfulness: 0.915 },
    { run: "run_0141", date: daysAgo(6), faithfulness: 0.923 },
    { run: "run_0142", date: daysAgo(1), faithfulness: 0.931 },
  ],
};
