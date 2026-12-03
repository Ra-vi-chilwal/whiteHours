"""
Offline eval harness. Measures the retriever and the scorer against labelled cases built from the
question bank, plus hand-written queries. Run with: uv run python -m scripts.run_evals
"""

import re
import secrets
import subprocess

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.evals.models import EvalRun
from app.interview.scoring import keyword_grade
from app.knowledge.models import Article, Question
from app.rag.retriever import BM25Index, tokenize
from app.rag.service import _extractive, _sources

# (query, expected article url) written by hand, phrased the way people actually ask
HAND_CASES = [
    ("How does Stripe rate limit its API?", "https://stripe.com/blog/rate-limiters"),
    ("what happens when the limiter's redis goes down", "https://stripe.com/blog/rate-limiters"),
    ("load shedding for critical requests", "https://stripe.com/blog/rate-limiters"),
    ("how do idempotency keys prevent double charges", "https://stripe.com/blog/idempotency"),
    ("recovery points and atomic phases for retries", "https://brandur.org/idempotency-keys"),
    ("EVCache cross-region replication", "https://netflixtechblog.com/caching-for-a-global-netflix-7bcc457012f1"),
    ("near cache for hot keys in memcached", "https://netflixtechblog.com/ephemeral-volatile-caching-in-the-cloud-8eba7b124589"),
    ("why did Discord leave Cassandra", "https://discord.com/blog/how-discord-stores-trillions-of-messages"),
    ("partition size limit messages bucket 100 MB", "https://discord.com/blog/how-discord-stores-billions-of-messages"),
    ("hexagon grid for nearby drivers", "https://www.uber.com/blog/h3/"),
    ("consistent hashing gossip dispatch shards", "https://www.uber.com/blog/ringpop-open-source-nodejs-library/"),
]

LABELS = {
    "recall5": ("Recall@5", "pct", "How often the right article is in the top 5 results we hand to the model."),
    "mrr": ("MRR", "num", "How high the first right article ranks, on average. 1.0 means always first."),
    "faithfulness": ("Faithfulness", "pct", "Share of answer sentences that are supported by a cited excerpt."),
    "refusal": ("Refusal rate", "pct", "Share of questions where the app said it couldn't find an answer. Lower is not always better."),
    "scorer": ("Scorer error", "num", "Average gap between the rubric score and the expected score, on a 0–5 scale."),
}
ORDER = ["recall5", "mrr", "faithfulness", "refusal", "scorer"]


def _cases(db: Session) -> list[tuple[str, str]]:
    cases = list(HAND_CASES)
    for q in db.scalars(select(Question)):
        if q.source is None:
            continue
        cases.append((q.text, q.source.url))
        cases.append((q.followup_text, q.source.url))
    return cases


def _retrieval(index: BM25Index, cases: list[tuple[str, str]]) -> tuple[float, float]:
    hit5, rr = 0, 0.0
    for query, url in cases:
        ranked = [h.article.url for h in index.search(query, k=10)]
        if url in ranked[:5]:
            hit5 += 1
        if url in ranked:
            rr += 1 / (ranked.index(url) + 1)
    return hit5 / len(cases), rr / len(cases)


def _faithfulness(index: BM25Index, cases: list[tuple[str, str]], min_score: float) -> tuple[float, float]:
    """A sentence is supported when >= 60% of its content words appear in the source it cites."""
    supported = total = refused = 0
    for query, _ in cases:
        hits = [h for h in index.search(query, k=4) if h.score >= min_score]
        if not hits:
            refused += 1
            continue
        sources = _sources(hits, query)
        answer = _extractive(query, sources)
        by_n = {s["n"]: set(tokenize(s["_body"])) for s in sources}
        for m in re.finditer(r"(.+?)\[(\d+)\][.!?]?", answer):
            words = set(tokenize(m.group(1)))
            if not words:
                continue
            total += 1
            if len(words & by_n.get(int(m.group(2)), set())) / len(words) >= 0.6:
                supported += 1
    return (supported / total if total else 0.0), refused / len(cases)


def _scorer_error(db: Session) -> float:
    """Strong answers (every rubric idea) should score 5, one-liners 1."""
    gaps = []
    for q in db.scalars(select(Question)):
        strong = ". ".join(f"First, {r['point'].lower()} using {r['keys'][0]} because of the trade-off" for r in q.rubric)
        weak = "I would use a database."
        _, c_strong, *_ = keyword_grade(strong, q.rubric)
        _, c_weak, *_ = keyword_grade(weak, q.rubric)
        gaps += [abs(5 - c_strong), abs(1 - c_weak)]
    return sum(gaps) / len(gaps) if gaps else 0.0


def _commit() -> str:
    try:
        return subprocess.run(["git", "rev-parse", "--short", "HEAD"], capture_output=True, text=True, timeout=5).stdout.strip() or "local"
    except Exception:  # noqa: BLE001
        return "local"


def run(db: Session, min_score: float) -> EvalRun:
    articles = list(db.scalars(select(Article)))
    if not articles:
        raise RuntimeError("No articles indexed. Run `uv run python -m scripts.seed` first.")
    cases = _cases(db)

    configs = {
        "Body only (BM25)": BM25Index(articles, title_boost=0),
        "BM25 + title boost": BM25Index(articles, title_boost=3),
    }
    ablation = []
    for name, idx in configs.items():
        r5, mrr = _retrieval(idx, cases)
        faith, _ = _faithfulness(idx, cases, min_score)
        ablation.append({"config": name, "recall5": round(r5, 3), "mrr": round(mrr, 3), "faithfulness": round(faith, 3)})

    prod = configs["BM25 + title boost"]
    r5, mrr = _retrieval(prod, cases)
    faith, refusal = _faithfulness(prod, cases, min_score)
    metrics = {
        "recall5": round(r5, 3),
        "mrr": round(mrr, 3),
        "faithfulness": round(faith, 3),
        "refusal": round(refusal, 3),
        "scorer": round(_scorer_error(db), 3),
    }
    run_ = EvalRun(id=f"run_{secrets.token_hex(3)}", commit=_commit(), questions=len(cases), metrics=metrics, ablation=ablation)
    db.add(run_)
    db.commit()
    return run_


def latest(db: Session) -> dict:
    runs = list(db.scalars(select(EvalRun).order_by(EvalRun.created_at.desc()).limit(12)))
    if not runs:
        return {"run": None, "metrics": [], "ablation": [], "history": []}
    cur, prev = runs[0], (runs[1] if len(runs) > 1 else None)
    metrics = []
    for key in ORDER:
        if key not in cur.metrics:
            continue
        label, fmt, explain = LABELS[key]
        before = prev.metrics.get(key) if prev else None
        metrics.append(
            {
                "key": key,
                "label": label,
                "value": cur.metrics[key],
                "format": fmt,
                "delta": round(cur.metrics[key] - before, 3) if before is not None else 0,
                "explain": explain,
            }
        )
    return {
        "run": {"id": cur.id, "date": cur.created_at.isoformat(), "commit": cur.commit, "questions": cur.questions},
        "metrics": metrics,
        "ablation": cur.ablation,
        "history": [
            {"run": r.id, "date": r.created_at.isoformat(), "faithfulness": r.metrics.get("faithfulness", 0)}
            for r in reversed(runs)
        ],
    }
