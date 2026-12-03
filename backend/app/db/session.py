from collections.abc import Generator

from sqlalchemy import create_engine, event
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import settings

_sqlite = settings.database_url.startswith("sqlite")

# SQLite is only for tests; Postgres options don't apply to it
engine = create_engine(
    settings.database_url,
    **(
        {"connect_args": {"check_same_thread": False}}
        if _sqlite
        else {"pool_size": 5, "max_overflow": 10, "pool_pre_ping": True, "connect_args": {"connect_timeout": 3}}
    ),
)

if _sqlite:

    @event.listens_for(engine, "connect")
    def _fk_on(dbapi_conn, _):  # SQLite ignores ON DELETE CASCADE unless asked
        dbapi_conn.execute("PRAGMA foreign_keys=ON")


SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)


def get_db() -> Generator[Session, None, None]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
