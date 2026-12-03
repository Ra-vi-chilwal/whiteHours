import psycopg
from app.core.config import settings

with psycopg.connect(settings.database_url) as conn:
    with conn.cursor() as cur:
        cur.execute("SELECT version();")
        print(cur.fetchone())

        cur.execute("SELECT extversion FROM pg_extension WHERE extname = 'vector';")
        row = cur.fetchone()
        print("pgvector version:", row[0])
