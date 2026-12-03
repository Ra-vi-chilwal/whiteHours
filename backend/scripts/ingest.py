"""
Add your own articles to the corpus.

Usage: uv run python -m scripts.ingest path/to/folder

Each file is either:
  *.json  {"company", "title", "url", "published"?, "topic"?, "excerpt"?, "body"}  (or a list of these)
  *.md / *.txt with a front-matter header:
      ---
      company: Stripe
      title: Scaling your API with rate limiters
      url: https://stripe.com/blog/rate-limiters
      published: 2017-03-30
      topic: Rate limiting
      ---
      Article text...
Re-ingesting the same URL updates the article.
"""

import json
import sys
from pathlib import Path

from app.db.session import SessionLocal
from app.knowledge.service import upsert_article
from app.rag.retriever import sentences

REQUIRED = ("company", "title", "url", "body")


def _parse_text(raw: str) -> dict:
    meta, body = {}, raw
    if raw.startswith("---"):
        _, head, body = raw.split("---", 2)
        for line in head.strip().splitlines():
            k, _, v = line.partition(":")
            meta[k.strip()] = v.strip()
    meta["body"] = body.strip()
    return meta


def _normalise(d: dict) -> dict:
    missing = [k for k in REQUIRED if not d.get(k)]
    if missing:
        raise ValueError(f"missing {', '.join(missing)}")
    excerpt = d.get("excerpt") or " ".join(sentences(d["body"])[:2])[:500]
    return {
        "company": d["company"], "title": d["title"], "url": d["url"], "published": d.get("published"),
        "topic": d.get("topic"), "excerpt": excerpt, "body": d["body"],
    }


def main(folder: str) -> None:
    files = [p for p in Path(folder).rglob("*") if p.suffix.lower() in {".json", ".md", ".txt"}]
    ok = 0
    with SessionLocal() as db:
        for p in files:
            raw = p.read_text(encoding="utf-8")
            items = json.loads(raw) if p.suffix == ".json" else _parse_text(raw)
            for item in items if isinstance(items, list) else [items]:
                try:
                    upsert_article(db, _normalise(item))
                    ok += 1
                except ValueError as e:
                    print(f"skip {p.name}: {e}")
        db.commit()
    print(f"Ingested {ok} articles from {len(files)} files.")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(sys.argv[1])
