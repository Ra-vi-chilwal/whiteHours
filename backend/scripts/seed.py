"""Load the starter corpus + question bank, then run evals once. Usage: uv run python -m scripts.seed"""

from app.core.config import settings
from app.db.session import SessionLocal
from app.evals.runner import run
from app.knowledge.service import seed

if __name__ == "__main__":
    with SessionLocal() as db:
        articles, questions = seed(db)
        print(f"Seeded {articles} articles and {questions} questions.")
        r = run(db, settings.ask_min_score)
        print(f"Eval {r.id}: {r.metrics}")
