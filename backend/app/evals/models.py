from sqlalchemy import JSON, Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base, TimestampMixin


class EvalRun(TimestampMixin, Base):
    """One run of `scripts/run_evals.py`. Metrics/ablation are stored in the API's response shape."""

    __tablename__ = "eval_runs"

    id: Mapped[str] = mapped_column(String(20), primary_key=True)
    commit: Mapped[str] = mapped_column(String(40))
    questions: Mapped[int] = mapped_column(Integer)
    # {"recall5": .., "mrr": .., "faithfulness": .., "refusal": .., "scorer": ..}
    metrics: Mapped[dict] = mapped_column(JSON)
    ablation: Mapped[list] = mapped_column(JSON)
