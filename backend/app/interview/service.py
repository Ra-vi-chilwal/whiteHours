import random
import uuid
from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.exceptions import AppError
from app.interview.models import InterviewSession
from app.interview.schemas import AnswerIn, StartIn
from app.interview.scoring import overall, score_answer
from app.knowledge.models import Question
from app.knowledge.service import source_of


def _now() -> datetime:
    return datetime.now(timezone.utc)


def as_utc(dt: datetime) -> datetime:
    return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)


def _elapsed(s: InterviewSession) -> float:
    end = as_utc(s.ended_at) if s.ended_at else _now()
    return max(0.0, (end - as_utc(s.started_at)).total_seconds())


def _clock(sec: float) -> str:
    sec = int(sec)
    return f"{sec // 60:02d}:{sec % 60:02d}"


def load_bank(db: Session) -> dict[str, Question]:
    return {q.slug: q for q in db.scalars(select(Question))}


def _question_out(s: InterviewSession, bank: dict[str, Question]) -> dict | None:
    if s.phase == "done":
        return None
    q = bank.get(s.plan[s.q_index])
    if q is None:
        return None
    follow = s.phase == "followup"
    return {
        "id": f"{s.id}-{s.q_index}-{s.phase}",
        "text": q.followup_text if follow else q.text,
        "topic": q.topic,
        "company": q.company,
        "isFollowup": follow,
        "index": s.q_index + 1,
        "total": len(s.plan),
        "rubricSize": len(q.followup_rubric if follow else q.rubric),
    }


def session_out(s: InterviewSession, bank: dict[str, Question]) -> dict:
    return {
        "id": s.id,
        "level": s.level,
        "mode": s.mode,
        "topics": s.topics,
        "length": len(s.plan),
        "startedAt": as_utc(s.started_at).isoformat(),
        "elapsed_sec": round(_elapsed(s)),
        "status": "done" if s.phase == "done" else "active",
        "current": _question_out(s, bank),
        "transcript": s.transcript,
    }


def get_owned(db: Session, user_id: uuid.UUID, session_id: str, lock: bool = False) -> InterviewSession:
    # lock=True: a second submit for the same interview waits until the first is saved
    s = db.get(InterviewSession, session_id, with_for_update=lock)
    if s is None or s.user_id != user_id:
        raise AppError(404, "not_found", "This interview doesn't exist, or it belongs to another account.")
    return s


def start(db: Session, user_id: uuid.UUID, data: StartIn) -> tuple[InterviewSession, dict]:
    bank = load_bank(db)
    if not bank:
        raise AppError(503, "unavailable", "The question bank is empty. Run `uv run python -m scripts.seed` on the server.")
    by_topic: dict[str, list[Question]] = {}
    for q in bank.values():
        by_topic.setdefault(q.topic, []).append(q)

    wanted = list(dict.fromkeys(t for t in data.topics if t in by_topic))
    if data.topics and not wanted:
        raise AppError(422, "unknown_topic", f"No questions for: {', '.join(data.topics)}.")
    pool = wanted or random.sample(list(by_topic), len(by_topic))

    # Questions this user has had before go to the back of each topic's queue
    seen = {
        slug
        for plan in db.scalars(select(InterviewSession.plan).where(InterviewSession.user_id == user_id))
        for slug in plan
    }
    queues = {
        t: sorted(by_topic[t], key=lambda q: (q.slug in seen, random.random())) for t in pool
    }

    # Round-robin over topics, never repeating a question. If the chosen topics run out,
    # the interview is shorter than asked rather than asking the same thing twice.
    plan: list[str] = []
    while len(plan) < data.length and any(queues.values()):
        for t in pool:
            if queues[t] and len(plan) < data.length:
                plan.append(queues[t].pop(0).slug)

    s = InterviewSession(
        user_id=user_id,
        level=data.level,
        mode=data.mode,
        topics=list(dict.fromkeys(bank[p].topic for p in plan)),
        plan=plan,
        q_index=0,
        phase="main",
        started_at=_now(),
        transcript=[],
        turns=[],
    )
    first = bank[plan[0]]
    s.transcript = [{"speaker": "agent", "text": first.text, "at": "00:00", "final": True}]
    db.add(s)
    db.commit()
    return s, _question_out(s, bank)


def answer(db: Session, user_id: uuid.UUID, session_id: str, data: AnswerIn) -> dict:
    s = get_owned(db, user_id, session_id, lock=True)
    if s.phase == "done":
        raise AppError(409, "interview_ended", "This interview has already ended.")
    expected = f"{s.id}-{s.q_index}-{s.phase}"
    if data.question_id and data.question_id != expected:
        # A double submit, or an old tab: don't score this text against a different question
        raise AppError(409, "stale_question", "That question was already answered. Reload to see where the interview is.")
    bank = load_bank(db)
    q = bank.get(s.plan[s.q_index])
    if q is None:
        raise AppError(409, "question_missing", "This question was removed from the bank. End the interview and start a new one.")

    follow = s.phase == "followup"
    current = _question_out(s, bank)
    score = score_answer(
        question=q.followup_text if follow else q.text,
        rubric=q.followup_rubric if follow else q.rubric,
        text=data.text,
        level=s.level,
        evidence=source_of(q.source),
        mode=data.mode,
        voice=data.voice.model_dump() if data.voice else None,
    )

    transcript = [*s.transcript, {"speaker": "user", "text": data.text, "at": _clock(_elapsed(s)), "final": True}]
    turns = list(s.turns)
    if not follow:
        turns.append({"question": current, "answer": data.text, "score": score})
        s.phase = "followup"
    else:
        last = dict(turns[-1])
        last["followup"] = {"question": q.followup_text, "answer": data.text, "score": score}
        turns[-1] = last
        if s.q_index + 1 >= len(s.plan):
            s.phase = "done"
            s.ended_at = _now()
        else:
            s.q_index += 1
            s.phase = "main"

    nxt = _question_out(s, bank)
    if nxt:
        transcript.append({"speaker": "agent", "text": nxt["text"], "at": _clock(_elapsed(s)), "final": True})
    # Reassign so SQLAlchemy sees the JSON columns changed
    s.transcript, s.turns = transcript, turns
    db.commit()

    if nxt is None:
        nxt_out = {"type": "done"}
    else:
        nxt_out = {"type": "followup" if nxt["isFollowup"] else "question", "question": nxt}
    return {"score": score, "next": nxt_out}


def end(db: Session, user_id: uuid.UUID, session_id: str) -> None:
    s = get_owned(db, user_id, session_id)
    if s.phase != "done":
        s.phase = "done"
        s.ended_at = _now()
        db.commit()


def overall_of(turns: list[dict]) -> float:
    if not turns:
        return 0.0
    return round(sum(overall(t["score"]) for t in turns) / len(turns), 1)


def summary_of(s: InterviewSession) -> dict:
    return {
        "id": s.id,
        "date": as_utc(s.started_at).isoformat(),
        "topics": s.topics,
        "mode": s.mode,
        "overall": overall_of(s.turns),
        "duration_sec": round(_elapsed(s)),
        "questions": len(s.plan),
    }


def _reading(db: Session, s: InterviewSession) -> list[dict]:
    bank = load_bank(db)
    seen, out = set(), []
    for t in s.turns:
        q = next((b for b in bank.values() if b.text == t["question"]["text"]), None)
        if q is None or q.source is None or q.source.url in seen:
            continue
        seen.add(q.source.url)
        missing = t["score"]["missing"]
        reason = (
            f"You missed “{missing[0].lower()}” in Q{t['question']['index']}."
            if missing
            else f"Background for the {q.topic.lower()} question."
        )
        a = q.source
        out.append({"company": a.company, "title": a.title, "url": a.url, "published": a.published or "", "reason": reason})
    return out


def _summary_text(s: InterviewSession) -> str:
    if not s.turns:
        return ""
    missed = [m for t in s.turns for m in t["score"]["missing"]]
    answered = len(s.turns)
    head = f"You answered {answered} of {len(s.plan)} questions."
    if not missed:
        return f"{head} You covered every rubric point. Next time, try a harder level."
    top = " and ".join(m.lower() for m in missed[:2])
    return f"{head} The points you missed most were about {top}. Bring those up before you're asked next time."


def report(db: Session, user_id: uuid.UUID, session_id: str) -> dict:
    s = get_owned(db, user_id, session_id)
    return {
        "id": s.id,
        "date": as_utc(s.started_at).isoformat(),
        "topics": s.topics,
        "mode": s.mode,
        "duration_sec": round(_elapsed(s)),
        "overall": overall_of(s.turns),
        "summary": s.summary or _summary_text(s),
        "turns": s.turns,
        "reading": _reading(db, s),
    }


def history(db: Session, user_id: uuid.UUID) -> list[dict]:
    rows = db.scalars(
        select(InterviewSession)
        .where(InterviewSession.user_id == user_id, InterviewSession.phase == "done")
        .order_by(InterviewSession.started_at.desc())
    )
    return [summary_of(s) for s in rows if s.turns]
