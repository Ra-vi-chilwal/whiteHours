"""
In-memory BM25 over the article corpus. The corpus is small (hundreds of articles), so a
pure-Python index rebuilt on change is fast and needs no extra infrastructure.
"""

import math
import re
import threading
from collections import Counter
from dataclasses import dataclass

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.knowledge.models import Article

_STOP = set(
    "a an and are as at be but by can do does for from has have how i if in into is it its of on or so "
    "that the their them then there these they this to was we what when where which who why will with "
    "you your design would should could about".split()
)
_WORD = re.compile(r"[a-z0-9]+(?:[-_][a-z0-9]+)*")
_SENT = re.compile(r"(?<=[.!?])\s+")


def _stem(w: str) -> str:
    for suf in ("ing", "ies", "ed", "es", "s"):
        if len(w) > len(suf) + 2 and w.endswith(suf):
            return w[: -len(suf)] + ("y" if suf == "ies" else "")
    return w


def tokenize(text: str) -> list[str]:
    return [_stem(w) for w in _WORD.findall(text.lower()) if w not in _STOP]


def sentences(text: str) -> list[str]:
    return [s.strip() for s in _SENT.split(text) if s.strip()]


@dataclass
class Hit:
    article: Article
    score: float


@dataclass
class _Doc:
    article: Article
    tf: Counter
    length: int


class BM25Index:
    def __init__(self, articles: list[Article], k1: float = 1.4, b: float = 0.75, title_boost: int = 3):
        self.k1, self.b = k1, b
        self.docs: list[_Doc] = []
        for a in articles:
            # Title and company repeated = cheap field boost
            text_tokens = tokenize(f"{a.title} {a.company} {a.topic or ''}") * title_boost + tokenize(f"{a.excerpt} {a.body}")
            self.docs.append(_Doc(a, Counter(text_tokens), len(text_tokens)))
        n = len(self.docs)
        self.avgdl = sum(d.length for d in self.docs) / n if n else 0.0
        df: Counter = Counter()
        for d in self.docs:
            df.update(d.tf.keys())
        self.idf = {t: math.log(1 + (n - c + 0.5) / (c + 0.5)) for t, c in df.items()}

    def search(self, query: str, k: int = 5, company: str | None = None) -> list[Hit]:
        q = tokenize(query)
        hits: list[Hit] = []
        for d in self.docs:
            if company and d.article.company.lower() != company.lower():
                continue
            s = 0.0
            for t in q:
                f = d.tf.get(t)
                if not f:
                    continue
                s += self.idf[t] * f * (self.k1 + 1) / (f + self.k1 * (1 - self.b + self.b * d.length / self.avgdl))
            if s > 0:
                hits.append(Hit(d.article, s))
        hits.sort(key=lambda h: h.score, reverse=True)
        return hits[:k]


_lock = threading.Lock()
_cache: dict = {"key": None, "index": None}


def get_index(db: Session) -> BM25Index:
    """Cached index; rebuilt when the article count or last update changes."""
    key = db.execute(select(func.count(Article.id), func.max(Article.updated_at))).one()
    key = (key[0], str(key[1]))
    with _lock:
        if _cache["key"] != key:
            articles = list(db.scalars(select(Article)))
            for a in articles:
                db.expunge(a)  # detached: the index outlives this session
            _cache["index"] = BM25Index(articles)
            _cache["key"] = key
        return _cache["index"]


def best_sentences(text: str, query: str, n: int = 2, min_overlap: int = 1) -> list[str]:
    """The n sentences of `text` with the most query-term overlap, in original order."""
    q = set(tokenize(query))
    scored = [(len(q & set(tokenize(s))), i, s) for i, s in enumerate(sentences(text))]
    top = sorted(scored, key=lambda x: (-x[0], x[1]))[:n]
    return [s for score, _, s in sorted(top, key=lambda x: x[1]) if score >= min_overlap]
