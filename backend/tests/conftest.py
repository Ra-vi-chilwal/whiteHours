import os
import tempfile

# Must be set before the app (and its settings) are imported
_db = os.path.join(tempfile.mkdtemp(), "test.db")
os.environ["DATABASE_URL"] = f"sqlite:///{_db}"
os.environ["JWT_SECRET_KEY"] = "test-secret-key-at-least-32-bytes-long!!"
os.environ["LLM_MODE"] = "off"  # tests never call Claude

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

import app.db.all_models  # noqa: E402,F401
from app.db.base import Base  # noqa: E402
from app.db.session import SessionLocal, engine  # noqa: E402
from app.knowledge.service import seed  # noqa: E402
from app.main import app  # noqa: E402


@pytest.fixture(scope="session", autouse=True)
def _schema():
    Base.metadata.create_all(engine)
    with SessionLocal() as db:
        seed(db)
    yield
    engine.dispose()


@pytest.fixture
def client() -> TestClient:
    return TestClient(app)


@pytest.fixture
def auth(client):
    """Signs up a fresh user and returns Authorization headers."""
    import secrets

    email = f"u{secrets.token_hex(4)}@example.com"
    r = client.post("/auth/signup", json={"name": "Test", "email": email, "password": "password123", "level": "senior"})
    assert r.status_code == 201, r.text
    return {"Authorization": f"Bearer {r.json()['access_token']}"}
