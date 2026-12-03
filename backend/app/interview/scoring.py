"""
Answer scoring. With Claude: a structured-output grader that judges each rubric point.
Without: keyword matching per rubric point plus length/structure heuristics (same as the mocks).
"""

import logging
import re

import anthropic
from pydantic import BaseModel, Field

from app.core.config import settings
from app.core.llm import FALLBACK_BETA, get_client

log = logging.getLogger(__name__)


class _PointVerdict(BaseModel):
    index: int = Field(description="0-based index of the rubric point")
    covered: bool


class _Grade(BaseModel):
    points: list[_PointVerdict]
    correctness: int = Field(description="0-5")
    depth: int = Field(description="0-5")
    communication: int = Field(description="0-5")


GRADER_PROMPT = """You grade answers in a mock system design interview.
You get the question, a numbered rubric, the candidate's level, and the candidate's answer.

For each rubric point, decide whether the answer covers it. Covered means the idea is clearly present,
even in different words; a passing mention without substance is not covered.

Then give three integer scores from 0 to 5, calibrated to the candidate's level:
- correctness: are the technical choices right and the rubric ideas present?
- depth: numbers, trade-offs, failure modes, concrete mechanisms.
- communication: structure, clarity, stating assumptions before diving in.

Grade only what is written. An empty or off-topic answer scores 0 or 1."""


def _clamp(v: float) -> int:
    return max(0, min(5, int(round(v))))


def keyword_grade(text: str, rubric: list[dict]) -> tuple[list[bool], int, int, int]:
    low = text.lower()
    covered = [any(k in low for k in r["keys"]) for r in rubric]
    words = len(text.split())
    correctness = max(1, round(sum(covered) / max(1, len(rubric)) * 5))
    depth = 4 if words > 140 else 3 if words > 70 else 2 if words > 25 else 1
    if re.search(r"\d", text) and depth < 5:
        depth += 1 if words > 70 else 0
    communication = 4 if re.search(r"\n|first|then|because|trade-?off", text, re.I) else 3
    if words < 12:
        communication = 2
    return covered, correctness, depth, communication


def claude_grade(question: str, rubric: list[dict], text: str, level: str) -> tuple[list[bool], int, int, int] | None:
    client = get_client()
    if client is None:
        return None
    numbered = "\n".join(f"{i}. {r['point']}" for i, r in enumerate(rubric))
    try:
        res = client.beta.messages.parse(
            model=settings.claude_model,
            max_tokens=4000,
            betas=[FALLBACK_BETA],
            fallbacks="default",
            output_config={"effort": "low"},
            system=GRADER_PROMPT,
            messages=[
                {
                    "role": "user",
                    "content": f"Level: {level}\n\nQuestion: {question}\n\nRubric:\n{numbered}\n\n<answer>\n{text}\n</answer>",
                }
            ],
            output_format=_Grade,
        )
    except anthropic.APIError as e:
        log.warning("Claude grading failed (%s); using keyword scoring", e)
        return None
    grade = res.parsed_output
    if res.stop_reason == "refusal" or grade is None:
        return None
    covered = [False] * len(rubric)
    for p in grade.points:
        if 0 <= p.index < len(rubric):
            covered[p.index] = p.covered
    return covered, _clamp(grade.correctness), _clamp(grade.depth), _clamp(grade.communication)


def score_answer(
    question: str, rubric: list[dict], text: str, level: str, evidence: list[dict], mode: str, voice: dict | None
) -> dict:
    result = claude_grade(question, rubric, text, level) or keyword_grade(text, rubric)
    covered, correctness, depth, communication = result
    points = [{"point": r["point"], "covered": c} for r, c in zip(rubric, covered)]
    return {
        "correctness": correctness,
        "depth": depth,
        "communication": communication,
        "covered": [p["point"] for p in points if p["covered"]],
        "missing": [p["point"] for p in points if not p["covered"]],
        "evidence": evidence,
        "rubric": points,
        **({"voice": voice} if mode == "voice" and voice else {}),
    }


def overall(score: dict) -> float:
    return (score["correctness"] + score["depth"] + score["communication"]) / 3
