import json
import logging
import re
import secrets
import uuid
from collections.abc import Iterator

import anthropic
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.exceptions import AppError
from app.core.llm import FALLBACK_BETA, get_client
from app.db.session import SessionLocal
from app.rag.models import AskTrace
from app.rag.retriever import Hit, best_sentences, get_index

log = logging.getLogger(__name__)


def search(db: Session, question: str, company: str | None) -> list[Hit]:
    return get_index(db).search(question, k=8, company=company)


def save_feedback(db: Session, user_id: uuid.UUID, trace_id, value) -> None:
    trace = db.get(AskTrace, trace_id)
    if trace is None or trace.user_id != user_id:
        raise AppError(404, "not_found", "That answer is no longer on record.")
    trace.feedback = value
    db.commit()

TOP_K = 4
NO_ANSWER = "NO_ANSWER"

SYSTEM_PROMPT = f"""You answer system design questions for engineers preparing for interviews.
You may only use the numbered sources in the user's message, which are notes on engineering blog posts.

Rules:
- Write 2 to 5 sentences of plain prose. No headings, lists or markdown.
- After every claim, cite the source it came from as [n]. Use only the numbers you were given.
- Do not add facts that are not in the sources, even if you know them.
- If the sources do not answer the question, reply with exactly {NO_ANSWER} and nothing else."""


def _sources(hits: list[Hit], question: str) -> list[dict]:
    out = []
    for i, h in enumerate(hits, start=1):
        a = h.article
        picked = best_sentences(a.body, question, n=2)
        out.append(
            {
                "n": i,
                "company": a.company,
                "title": a.title,
                "url": a.url,
                "published": a.published,
                # Cite the passage that matched; fall back to the article's own excerpt
                "excerpt": " ".join(picked) if picked else a.excerpt,
                "_body": a.body,
            }
        )
    return out


def _public(sources: list[dict]) -> list[dict]:
    return [{k: v for k, v in s.items() if not k.startswith("_")} for s in sources]


def _line(obj: dict) -> bytes:
    return (json.dumps(obj) + "\n").encode()


def _words(text: str) -> Iterator[str]:
    for m in re.finditer(r"\S+\s*", text):
        yield m.group(0)


def _extractive(question: str, sources: list[dict]) -> str:
    """Offline answer: the best-matching sentences from the top sources, each cited."""
    parts: list[str] = []
    for s in sources[:3]:
        # The top source gets two sentences; others only if they clearly match the question
        primary = s["n"] == 1
        for sent in best_sentences(s["_body"], question, n=2 if primary else 1, min_overlap=1 if primary else 2):
            sent = sent.rstrip()
            end = sent[-1] if sent[-1] in ".!?" else "."
            parts.append(f"{sent.rstrip('.!?')} [{s['n']}]{end}")
    return " ".join(parts)


def _claude_stream(question: str, sources: list[dict]) -> Iterator[str]:
    client = get_client()
    assert client is not None
    numbered = "\n\n".join(
        f"[{s['n']}] {s['company']} — {s['title']} ({s['published'] or 'undated'})\n{s['_body']}" for s in sources
    )
    with client.beta.messages.stream(
        model=settings.claude_model,
        max_tokens=4000,
        betas=[FALLBACK_BETA],
        fallbacks="default",
        output_config={"effort": "low"},
        system=SYSTEM_PROMPT,
        messages=[{"role": "user", "content": f"Sources:\n\n{numbered}\n\nQuestion: {question}"}],
    ) as stream:
        yield from stream.text_stream
        final = stream.get_final_message()
        if final.stop_reason == "refusal":
            raise RuntimeError("refusal")


def ask_stream(user_id: uuid.UUID, question: str, company: str | None, hits: list[Hit]) -> Iterator[bytes]:
    trace_id = secrets.token_hex(4)
    answer, cited, refused, engine = "", [], False, "extractive"

    relevant = [h for h in hits if h.score >= settings.ask_min_score]
    sources = _sources(relevant[:TOP_K], question)

    try:
        if not sources:
            refused = True
        elif get_client() is not None:
            engine = "claude"
            buffer, streaming = "", False
            try:
                for chunk in _claude_stream(question, sources):
                    answer += chunk
                    if streaming:
                        yield _line({"type": "token", "text": chunk})
                        continue
                    buffer += chunk
                    # Hold the first few characters back until we know it isn't the NO_ANSWER sentinel
                    if len(buffer.strip()) >= len(NO_ANSWER) or not NO_ANSWER.startswith(buffer.strip()):
                        if buffer.strip().startswith(NO_ANSWER):
                            break
                        streaming = True
                        yield _line({"type": "token", "text": buffer})
                if answer.strip().startswith(NO_ANSWER):
                    refused, answer = True, ""
                elif not streaming and buffer:
                    yield _line({"type": "token", "text": buffer})
            except (anthropic.APIError, RuntimeError) as e:
                log.warning("Claude /ask failed (%s); using extractive answer", e)
                if answer:
                    # Part of an answer already reached the client; finish honestly rather than restart
                    answer += " (The answer was cut off. Try again.)"
                    yield _line({"type": "token", "text": " (The answer was cut off. Try again.)"})
                else:
                    engine = "extractive"
                    answer = _extractive(question, sources)
                    for w in _words(answer):
                        yield _line({"type": "token", "text": w})
        else:
            answer = _extractive(question, sources)
            refused = not answer
            for w in _words(answer):
                yield _line({"type": "token", "text": w})

        if not refused:
            used = {int(n) for n in re.findall(r"\[(\d+)\]", answer)}
            cited = [s for s in sources if s["n"] in used] or sources[:1]
        yield _line(
            {"type": "done", "answer": answer, "sources": _public(cited), "trace_id": trace_id, "refused": refused}
        )
    finally:
        _save_trace(trace_id, user_id, question, company, answer, _public(cited), refused, engine)


def _save_trace(trace_id, user_id, question, company, answer, sources, refused, engine) -> None:
    # The request's DB session is already closed while the response streams, so open a fresh one
    try:
        with SessionLocal() as db:
            db.add(
                AskTrace(
                    id=trace_id, user_id=user_id, question=question, company=company,
                    answer=answer, sources=sources, refused=refused, engine=engine,
                )
            )
            db.commit()
    except Exception:  # noqa: BLE001 - logging a trace must never break the answer
        log.exception("Couldn't save ask trace %s", trace_id)
