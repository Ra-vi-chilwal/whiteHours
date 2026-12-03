import secrets
import uuid
from datetime import datetime

from sqlalchemy import JSON, DateTime, ForeignKey, Integer, String, func
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base, TimestampMixin


def new_session_id() -> str:
    return f"s_{secrets.token_hex(4)}"


class InterviewSession(TimestampMixin, Base):
    """
    One mock interview. `plan` is the list of question slugs; `transcript` and `turns`
    are stored as JSON in exactly the shape the frontend reads (TranscriptLine[], ReportTurn[]).
    """

    __tablename__ = "interview_sessions"

    id: Mapped[str] = mapped_column(String(20), primary_key=True, default=new_session_id)
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    level: Mapped[str] = mapped_column(String(20))
    mode: Mapped[str] = mapped_column(String(10))
    topics: Mapped[list] = mapped_column(JSON)
    plan: Mapped[list] = mapped_column(JSON)
    q_index: Mapped[int] = mapped_column(Integer, default=0)
    # main | followup | done
    phase: Mapped[str] = mapped_column(String(10), default="main")
    started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    ended_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    transcript: Mapped[list] = mapped_column(JSON, default=list)
    turns: Mapped[list] = mapped_column(JSON, default=list)
    summary: Mapped[str | None] = mapped_column(String(2000))
