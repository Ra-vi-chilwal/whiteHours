from app.knowledge.seed_data import QUESTIONS

_BY_TEXT = {q["text"]: q for q in QUESTIONS}
_BY_FOLLOWUP = {q["followup_text"]: q for q in QUESTIONS}


def rubric_for(question_text: str) -> list[dict]:
    if question_text in _BY_TEXT:
        return _BY_TEXT[question_text]["rubric"]
    return _BY_FOLLOWUP[question_text]["followup_rubric"]


def strong_answer(question_text: str) -> str:
    """An answer that hits the first keyword of every rubric point, with structure and numbers."""
    parts = [f"{r['keys'][0]} because it addresses {r['point'].lower()}" for r in rubric_for(question_text)]
    return "First, requirements: 10k requests per second.\n" + ". Then ".join(parts) + ". The trade-off is cost."


WEAK_ANSWER = "I would put it in a database."
