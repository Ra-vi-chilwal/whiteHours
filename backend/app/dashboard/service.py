import uuid
from collections import defaultdict

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.interview.models import InterviewSession
from app.interview.scoring import overall
from app.interview.service import as_utc, summary_of
from app.knowledge.models import Question


def get_dashboard(db: Session, user_id: uuid.UUID) -> dict:
    sessions = list(
        db.scalars(
            select(InterviewSession)
            .where(InterviewSession.user_id == user_id)
            .order_by(InterviewSession.started_at.desc())
        )
    )
    done = [s for s in sessions if s.phase == "done" and s.turns]
    active = next((s for s in sessions if s.phase != "done"), None)

    out: dict = {"weakSpots": [], "recent": [summary_of(s) for s in done[:4]], "readNext": []}

    if done:
        last = done[0]
        out["lastSession"] = {"topic": last.topics[0] if last.topics else "", "date": as_utc(last.started_at).isoformat()}

    if active:
        out["unfinished"] = _unfinished(db, active)

    spots = _weak_spots(done)
    out["weakSpots"] = spots[:4]
    if spots:
        out["readNext"] = _read_next(db, done, spots[:3])
    return out


def _unfinished(db: Session, active: InterviewSession) -> dict:
    bank = {q.slug: q for q in db.scalars(select(Question))}
    q = bank.get(active.plan[active.q_index])
    updated = active.updated_at or active.started_at
    return {
        "id": active.id,
        "index": active.q_index + 1,
        "total": len(active.plan),
        "topic": q.topic if q else "",
        "pausedAt": as_utc(updated).isoformat(),
    }


def _weak_spots(done: list[InterviewSession]) -> list[dict]:
    # Har topic ka average score, main answer aur follow-up dono milake. Sabse kam wala pehle.
    per_topic: dict[str, list[float]] = defaultdict(list)
    for s in done:
        for t in s.turns:
            topic = t["question"]["topic"]
            per_topic[topic].append(overall(t["score"]))
            if t.get("followup", {}).get("score"):
                per_topic[topic].append(overall(t["followup"]["score"]))
    return sorted(
        ({"topic": k, "score": round(sum(v) / len(v), 1)} for k, v in per_topic.items()), key=lambda x: x["score"]
    )


def _read_next(db: Session, done: list[InterviewSession], spots: list[dict]) -> list[dict]:
    # Har weak topic ka source article, aur wo point jo sabse zyada miss hua
    bank_by_topic: dict[str, Question] = {}
    for q in db.scalars(select(Question)):
        bank_by_topic.setdefault(q.topic, q)

    out = []
    for spot in spots:
        q = bank_by_topic.get(spot["topic"])
        if not q or not q.source:
            continue
        missed = [m for s in done for t in s.turns if t["question"]["topic"] == spot["topic"] for m in t["score"]["missing"]]
        reason = (
            f"You keep missing “{max(set(missed), key=missed.count).lower()}”."
            if missed
            else f"{spot['topic']} is your lowest topic at {spot['score']}/5."
        )
        a = q.source
        out.append({"company": a.company, "title": a.title, "url": a.url, "published": a.published or "", "reason": reason})
    return out
