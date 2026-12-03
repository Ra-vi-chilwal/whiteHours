"""Run the eval suite and store the result (shown on /evals). Usage: uv run python -m scripts.run_evals"""

from app.core.config import settings
from app.db.session import SessionLocal
from app.evals.runner import run

if __name__ == "__main__":
    with SessionLocal() as db:
        r = run(db, settings.ask_min_score)
        print(f"{r.id} ({r.questions} cases)")
        for k, v in r.metrics.items():
            print(f"  {k:<13} {v}")
        for a in r.ablation:
            print(f"  {a['config']:<22} recall@5={a['recall5']} mrr={a['mrr']} faith={a['faithfulness']}")
