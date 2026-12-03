import uuid

from sqlalchemy import JSON, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, TimestampMixin


class Article(TimestampMixin, Base):
    """One engineering-blog article in the corpus. `body` is what retrieval searches."""

    __tablename__ = "articles"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    company: Mapped[str] = mapped_column(String(80), index=True)
    title: Mapped[str] = mapped_column(String(300))
    url: Mapped[str] = mapped_column(String(500), unique=True)
    published: Mapped[str | None] = mapped_column(String(10))  # YYYY-MM-DD
    topic: Mapped[str | None] = mapped_column(String(80), index=True)
    # Short passage shown in citations
    excerpt: Mapped[str] = mapped_column(Text)
    # Full searchable text (notes or the article itself)
    body: Mapped[str] = mapped_column(Text)


class Question(TimestampMixin, Base):
    """
    A main interview question with its follow-up. Rubrics are lists of
    {"point": str, "keys": [str]}: `keys` drive offline scoring, Claude sees only `point`.
    """

    __tablename__ = "questions"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    slug: Mapped[str] = mapped_column(String(80), unique=True)
    topic: Mapped[str] = mapped_column(String(80), index=True)
    company: Mapped[str] = mapped_column(String(80))
    text: Mapped[str] = mapped_column(Text)
    rubric: Mapped[list] = mapped_column(JSON)
    followup_text: Mapped[str] = mapped_column(Text)
    followup_rubric: Mapped[list] = mapped_column(JSON)
    source_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("articles.id", ondelete="SET NULL"))

    source: Mapped[Article | None] = relationship(lazy="joined")
