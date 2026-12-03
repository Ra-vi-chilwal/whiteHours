from logging.config import fileConfig

from alembic import context
from sqlalchemy import create_engine, pool

from app.core.config import settings
from app.db.base import Base
import app.db.all_models  # noqa: F401  (saare models load karo)

# alembic.ini ki settings (sirf logging ke liye)
config = context.config
if config.config_file_name is not None:
    fileConfig(config.config_file_name)

# Alembic ko batao: tables ki list yahan hai
target_metadata = Base.metadata

# Database ka URL .env se
DATABASE_URL = settings.database_url


def run_migrations_offline() -> None:
    """DB se connect kiye bina SQL file banana (kam use hota hai)."""
    context.configure(
        url=DATABASE_URL,
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
        compare_type=True,
    )
    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online() -> None:
    """DB se connect karke migrations chalana (hum yahi use karenge)."""
    engine = create_engine(DATABASE_URL, poolclass=pool.NullPool)

    with engine.connect() as connection:
        context.configure(
            connection=connection,
            target_metadata=target_metadata,
            compare_type=True,
        )
        with context.begin_transaction():
            context.run_migrations()


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()
