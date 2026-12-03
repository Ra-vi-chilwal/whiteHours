import uuid

from sqlalchemy import JSON, Boolean, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base, TimestampMixin


class AskTrace(TimestampMixin, Base):
    """Every /ask call, so feedback (and later debugging) can point at what was answered."""

    __tablename__ = "ask_traces"

    id: Mapped[str] = mapped_column(String(16), primary_key=True)
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    question: Mapped[str] = mapped_column(Text)
    company: Mapped[str | None] = mapped_column(String(80))
    answer: Mapped[str] = mapped_column(Text, default="")
    sources: Mapped[list] = mapped_column(JSON, default=list)
    refused: Mapped[bool] = mapped_column(Boolean, default=False)
    engine: Mapped[str] = mapped_column(String(20))  # "claude" | "extractive"
    feedback: Mapped[int | None] = mapped_column(Integer)  # 1 = helpful, -1 = not
