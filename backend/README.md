# Whiteboard Hour API

FastAPI + Postgres backend for the Whiteboard Hour system-design interview coach.

## Run it

```bash
docker compose up -d db              # from the repo root; Postgres on :5433
cd backend
cp .env.example .env                 # fill in JWT_SECRET_KEY (and ANTHROPIC_API_KEY if you have one)
uv sync
uv run alembic upgrade head
uv run python -m scripts.seed        # articles + question bank + a first eval run
uv run uvicorn app.main:app --reload --port 8010
```

The frontend expects the API on `http://localhost:8010` (see `frontend/.env`).

## Endpoints

| Area | Routes |
|---|---|
| Auth | `POST /auth/signup`, `/auth/login`, `/auth/refresh`, `/auth/logout`, `GET /auth/me` |
| Profile | `PUT /me`, `DELETE /me` |
| Dashboard | `GET /dashboard` |
| Ask | `POST /ask` (NDJSON stream of `token` events, then one `done`), `POST /feedback` |
| Interview | `POST /interview/start`, `GET /interview/{id}`, `POST /interview/{id}/answer`, `POST /interview/{id}/end`, `GET /interview/{id}/report`, `GET /interviews` |
| Evals | `GET /evals/latest` |
| Health | `GET /health` (reports DB status and whether Claude is enabled) |

## Claude vs offline

With `ANTHROPIC_API_KEY` set, `/ask` streams a cited answer from Claude over the retrieved
sources and interview answers are graded by Claude against the rubric (structured output).
Without a key everything still works: `/ask` returns the best-matching cited sentences and
scoring uses keyword matching per rubric point. `GET /health` shows which mode is active.

## Corpus

Retrieval is BM25 over the `articles` table, held in memory and rebuilt when articles change.
The seed corpus is study notes on 9 engineering-blog posts. Add your own:

```bash
uv run python -m scripts.ingest path/to/articles   # .json, .md or .txt with front matter
uv run python -m scripts.run_evals                 # Recall@5, MRR, faithfulness, refusal, scorer error
```

## Tests

```bash
uv run pytest            # API + interview engine, on a temporary SQLite DB; Claude is faked
cd ../frontend
npm test                 # MSW mock handlers
npm run e2e              # real browser (your Chrome) through a full interview; needs the API on :8010
```
