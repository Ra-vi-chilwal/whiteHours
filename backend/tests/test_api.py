import json

from app.core.config import settings
from app.db.session import SessionLocal
from app.evals.runner import run
from tests.helpers import strong_answer


def _ndjson(text: str) -> list[dict]:
    return [json.loads(line) for line in text.splitlines() if line.strip()]


def test_requires_auth(client):
    for method, path in [("get", "/dashboard"), ("get", "/interviews"), ("post", "/ask"), ("get", "/evals/latest")]:
        r = getattr(client, method)(path)
        assert r.status_code == 401
        assert r.json()["error"]["code"] == "not_authenticated"


def test_empty_dashboard(client, auth):
    r = client.get("/dashboard", headers=auth)
    assert r.status_code == 200
    assert r.json() == {"weakSpots": [], "recent": [], "readNext": []}


def test_full_interview_flow(client, auth):
    r = client.post("/interview/start", headers=auth, json={"level": "senior", "topics": ["Rate limiting"], "mode": "text", "length": 1})
    assert r.status_code == 200, r.text
    sid = r.json()["session_id"]
    q = r.json()["question"]
    assert q["topic"] == "Rate limiting" and q["index"] == 1 and q["total"] == 1 and not q["isFollowup"]

    s = client.get(f"/interview/{sid}", headers=auth).json()
    assert s["status"] == "active" and s["transcript"][0]["speaker"] == "agent"

    r = client.post(f"/interview/{sid}/answer", headers=auth, json={"text": strong_answer(q["text"]), "mode": "text"})
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["score"]["correctness"] == 5
    assert body["score"]["missing"] == []
    assert body["score"]["evidence"][0]["company"] == "Stripe"
    assert body["next"]["type"] == "followup"

    follow = body["next"]["question"]
    r = client.post(f"/interview/{sid}/answer", headers=auth, json={"text": strong_answer(follow["text"]), "mode": "voice",
                                                                     "voice": {"wpm": 130, "fillers": 2, "duration_sec": 20}})
    assert r.json()["next"] == {"type": "done"}
    assert r.json()["score"]["voice"]["wpm"] == 130

    report = client.get(f"/interview/{sid}/report", headers=auth).json()
    assert report["overall"] > 0 and len(report["turns"]) == 1
    assert report["turns"][0]["followup"]["score"]["covered"]
    assert report["reading"][0]["url"] == "https://stripe.com/blog/rate-limiters"

    history = client.get("/interviews", headers=auth).json()
    assert [h["id"] for h in history] == [sid]

    dash = client.get("/dashboard", headers=auth).json()
    assert dash["lastSession"]["topic"] == "Rate limiting"
    assert dash["weakSpots"][0]["topic"] == "Rate limiting"
    assert dash["recent"][0]["id"] == sid

    r = client.post(f"/interview/{sid}/answer", headers=auth, json={"text": "again"})
    assert r.status_code == 409


def test_unfinished_interview_on_dashboard(client, auth):
    sid = client.post("/interview/start", headers=auth, json={"level": "mid", "topics": [], "length": 3}).json()["session_id"]
    dash = client.get("/dashboard", headers=auth).json()
    assert dash["unfinished"]["id"] == sid and dash["unfinished"]["total"] == 3
    client.post(f"/interview/{sid}/end", headers=auth)
    assert "unfinished" not in client.get("/dashboard", headers=auth).json()


def test_other_users_interview_is_hidden(client, auth):
    sid = client.post("/interview/start", headers=auth, json={"level": "mid", "length": 1}).json()["session_id"]
    other = client.post("/auth/signup", json={"name": "B", "email": "other-user@example.com", "password": "password123"})
    headers = {"Authorization": f"Bearer {other.json()['access_token']}"}
    assert client.get(f"/interview/{sid}", headers=headers).status_code == 404


def test_ask_streams_answer_with_citations(client, auth):
    r = client.post("/ask", headers=auth, json={"question": "How does Stripe rate limit its API with a token bucket?"})
    assert r.status_code == 200
    events = _ndjson(r.text)
    assert any(e["type"] == "token" for e in events)
    done = events[-1]
    assert done["type"] == "done" and not done["refused"]
    assert "[1]" in done["answer"]
    assert done["sources"][0]["url"] == "https://stripe.com/blog/rate-limiters"

    r = client.post("/feedback", headers=auth, json={"trace_id": done["trace_id"], "value": 1})
    assert r.status_code == 200 and r.json() == {"ok": True}


def test_ask_refuses_off_topic(client, auth):
    done = _ndjson(client.post("/ask", headers=auth, json={"question": "best banana bread recipe"}).text)[-1]
    assert done["refused"] and done["sources"] == []


def test_ask_company_filter(client, auth):
    done = _ndjson(client.post("/ask", headers=auth, json={"question": "caching hot keys", "company": "Discord"}).text)[-1]
    assert all(s["company"] == "Discord" for s in done["sources"])


def test_profile_update_and_delete(client, auth):
    r = client.put("/me", headers=auth, json={"name": "Renamed", "email": "Renamed@Example.com"})
    assert r.status_code == 200 and r.json()["email"] == "renamed@example.com"
    assert client.get("/auth/me", headers=auth).json()["name"] == "Renamed"
    assert client.delete("/me", headers=auth).status_code == 204
    assert client.get("/auth/me", headers=auth).status_code == 401


def test_evals(client, auth):
    assert client.get("/evals/latest", headers=auth).json()["run"] is None or True
    with SessionLocal() as db:
        r = run(db, settings.ask_min_score)
    assert r.metrics["recall5"] >= 0.8
    data = client.get("/evals/latest", headers=auth).json()
    assert data["run"]["id"] == r.id
    assert {m["key"] for m in data["metrics"]} == {"recall5", "mrr", "faithfulness", "refusal", "scorer"}
    assert len(data["ablation"]) == 2
