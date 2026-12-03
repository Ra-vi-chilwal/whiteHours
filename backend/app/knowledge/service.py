from sqlalchemy import select
from sqlalchemy.orm import Session

from app.knowledge.models import Article, Question
from app.knowledge.seed_data import ARTICLES, QUESTIONS


def upsert_article(db: Session, data: dict) -> Article:
    article = db.scalar(select(Article).where(Article.url == data["url"]))
    if article is None:
        article = Article(**data)
        db.add(article)
    else:
        for k, v in data.items():
            setattr(article, k, v)
    return article


def seed(db: Session) -> tuple[int, int]:
    """Idempotent: inserts or updates the starter corpus and question bank."""
    for a in ARTICLES:
        upsert_article(db, a)
    db.flush()
    by_url = {a.url: a for a in db.scalars(select(Article))}
    for q in QUESTIONS:
        data = {k: v for k, v in q.items() if k != "source_url"}
        source = by_url.get(q["source_url"])
        data["source_id"] = source.id if source else None
        question = db.scalar(select(Question).where(Question.slug == q["slug"]))
        if question is None:
            db.add(Question(**data))
        else:
            for k, v in data.items():
                setattr(question, k, v)
    db.commit()
    return len(ARTICLES), len(QUESTIONS)


def source_of(article: Article | None, n: int = 1, excerpt: str | None = None) -> list[dict]:
    if article is None:
        return []
    return [
        {
            "n": n,
            "company": article.company,
            "title": article.title,
            "url": article.url,
            "excerpt": excerpt or article.excerpt,
            "published": article.published,
        }
    ]
