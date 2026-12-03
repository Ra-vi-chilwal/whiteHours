"""The mock interview, end to end through the HTTP API."""

from types import SimpleNamespace

import anthropic
import httpx
import pytest

from app.interview import scoring
from tests.helpers import WEAK_ANSWER, strong_answer


def _start(client, auth, **body):
    payload = {"level": "senior", "topics": [], "mode": "text", "length": 3, **body}
    r = client.post("/interview/start", headers=auth, json=payload)
    assert r.status_code == 200, r.text
    return r.json()["session_id"], r.json()["question"]


def _answer(client, auth, sid, question, text=None, **extra):
    body = {"text": text or strong_answer(question["text"]), "mode": "text", "question_id": question["id"], **extra}
    r = client.post(f"/interview/{sid}/answer", headers=auth, json=body)
    assert r.status_code == 200, r.text
    return r.json()


def test_full_three_question_interview(client, auth):
    sid, q = _start(client, auth, topics=["Caching", "Geo-sharding"], length=3)
    seen_texts, topics_asked = [], []

    for i in range(1, 4):
        assert q["index"] == i and q["total"] == 3 and not q["isFollowup"]
        seen_texts.append(q["text"])
        topics_asked.append(q["topic"])

        res = _answer(client, auth, sid, q)
        assert res["score"]["correctness"] == 5, res["score"]["missing"]
        assert res["score"]["missing"] == []
        assert len(res["score"]["rubric"]) == q["rubricSize"]
        assert res["score"]["evidence"], "every score cites its source article"
        assert res["next"]["type"] == "followup"

        follow = res["next"]["question"]
        assert follow["isFollowup"] and follow["index"] == i and follow["rubricSize"] == 3
        res = _answer(client, auth, sid, follow)
        q = res["next"].get("question")
        assert res["next"]["type"] == ("done" if i == 3 else "question")

    assert len(set(seen_texts)) == 3, "no question is asked twice"
    assert topics_asked[:2] in (["Caching", "Geo-sharding"], ["Geo-sharding", "Caching"]), "topics alternate"

    session = client.get(f"/interview/{sid}", headers=auth).json()
    assert session["status"] == "done" and session["current"] is None
    # agent question, user answer, agent follow-up, user answer — for each of 3 questions
    assert [l["speaker"] for l in session["transcript"]] == ["agent", "user"] * 6

    report = client.get(f"/interview/{sid}/report", headers=auth).json()
    assert len(report["turns"]) == 3
    assert all(t["followup"]["score"] for t in report["turns"])
    assert report["overall"] >= 3.5  # short answers keep depth moderate
    assert "covered every rubric point" in report["summary"]
    assert {a["company"] for a in report["reading"]} <= {"Netflix", "Uber"}

    assert sid in [h["id"] for h in client.get("/interviews", headers=auth).json()]


def test_weak_answer_scores_low_and_lists_missing_points(client, auth):
    sid, q = _start(client, auth, topics=["Idempotency"], length=1)
    score = _answer(client, auth, sid, q, text=WEAK_ANSWER)["score"]
    assert score["correctness"] <= 2 and score["depth"] == 1
    assert len(score["missing"]) >= 4
    assert [p["point"] for p in score["rubric"] if not p["covered"]] == score["missing"]


def test_one_topic_never_repeats_and_shortens_instead(client, auth):
    sid, q = _start(client, auth, topics=["Rate limiting"], length=5)
    assert q["total"] == 3, "only 3 rate-limiting questions exist, so the interview is 3 long"
    session = client.get(f"/interview/{sid}", headers=auth).json()
    assert session["length"] == 3


def test_recently_seen_questions_go_last(client, auth):
    texts = {_start(client, auth, topics=["Message storage"], length=1)[1]["text"] for _ in range(3)}
    assert len(texts) == 3, "three one-question interviews on one topic get three different questions"


def test_surprise_me_spans_topics(client, auth):
    sid, _ = _start(client, auth, topics=[], length=5)
    session = client.get(f"/interview/{sid}", headers=auth).json()
    assert len(session["topics"]) == 5


def test_resume_after_reload_shows_the_follow_up(client, auth):
    sid, q = _start(client, auth, topics=["Caching"], length=2)
    _answer(client, auth, sid, q)
    session = client.get(f"/interview/{sid}", headers=auth).json()
    assert session["status"] == "active"
    assert session["current"]["isFollowup"] and session["current"]["index"] == 1
    assert session["elapsed_sec"] >= 0

    dash = client.get("/dashboard", headers=auth).json()
    assert dash["unfinished"]["id"] == sid and dash["unfinished"]["index"] == 1


def test_double_submit_is_rejected_not_scored_twice(client, auth):
    sid, q = _start(client, auth, topics=["Caching"], length=2)
    _answer(client, auth, sid, q)
    # Same question id again (double click, second tab): must not be scored as the follow-up
    r = client.post(f"/interview/{sid}/answer", headers=auth, json={"text": "again", "question_id": q["id"]})
    assert r.status_code == 409 and r.json()["error"]["code"] == "stale_question"
    session = client.get(f"/interview/{sid}", headers=auth).json()
    assert len(session["transcript"]) == 3  # question, answer, follow-up — nothing extra


def test_end_early_keeps_scored_answers(client, auth):
    sid, q = _start(client, auth, topics=["Geo-sharding"], length=3)
    _answer(client, auth, sid, q)
    assert client.post(f"/interview/{sid}/end", headers=auth).json() == {"ok": True}

    report = client.get(f"/interview/{sid}/report", headers=auth).json()
    assert len(report["turns"]) == 1 and "followup" not in report["turns"][0]
    assert report["summary"].startswith("You answered 1 of 3 questions.")

    r = client.post(f"/interview/{sid}/answer", headers=auth, json={"text": "late answer"})
    assert r.status_code == 409 and r.json()["error"]["code"] == "interview_ended"
    assert "unfinished" not in client.get("/dashboard", headers=auth).json()


def test_end_before_any_answer_gives_empty_report_and_no_history(client, auth):
    sid, _ = _start(client, auth, length=3)
    client.post(f"/interview/{sid}/end", headers=auth)
    report = client.get(f"/interview/{sid}/report", headers=auth).json()
    assert report["turns"] == [] and report["summary"] == "" and report["overall"] == 0
    assert sid not in [h["id"] for h in client.get("/interviews", headers=auth).json()]


def test_voice_answers_keep_their_stats(client, auth):
    sid, q = _start(client, auth, mode="voice", length=1)
    voice = {"wpm": 142, "fillers": 6, "duration_sec": 108}
    score = _answer(client, auth, sid, q, mode="voice", voice=voice, duration_sec=108)["score"]
    assert score["voice"] == voice
    report = client.get(f"/interview/{sid}/report", headers=auth).json()
    assert report["mode"] == "voice" and report["turns"][0]["score"]["voice"]["wpm"] == 142


@pytest.mark.parametrize(
    "body, code",
    [
        ({"level": "senior", "length": 0}, 422),
        ({"level": "senior", "length": 9}, 422),
        ({"level": "principal", "length": 3}, 422),
        ({"level": "senior", "topics": ["Knitting"], "length": 3}, 422),
    ],
)
def test_start_validation(client, auth, body, code):
    r = client.post("/interview/start", headers=auth, json=body)
    assert r.status_code == code and "error" in r.json()


def test_blank_answer_is_rejected(client, auth):
    sid, q = _start(client, auth, length=1)
    r = client.post(f"/interview/{sid}/answer", headers=auth, json={"text": "   ", "question_id": q["id"]})
    assert r.status_code == 422


def test_unknown_interview_is_404(client, auth):
    for method, path in [("get", "/interview/s_nope"), ("get", "/interview/s_nope/report"), ("post", "/interview/s_nope/end")]:
        assert getattr(client, method)(path, headers=auth).status_code == 404


# ---------- Claude grading path (no network: the client is faked) ----------


class _FakeMessages:
    def __init__(self, result=None, error=None):
        self.result, self.error, self.calls = result, error, []

    def parse(self, **kwargs):
        self.calls.append(kwargs)
        if self.error:
            raise self.error
        return self.result


def _fake_client(messages):
    return SimpleNamespace(beta=SimpleNamespace(messages=messages))


def test_claude_grades_when_enabled(client, auth, monkeypatch):
    grade = scoring._Grade(
        points=[scoring._PointVerdict(index=0, covered=True), scoring._PointVerdict(index=2, covered=True)],
        correctness=3, depth=4, communication=5,
    )
    fake = _FakeMessages(SimpleNamespace(parsed_output=grade, stop_reason="end_turn"))
    monkeypatch.setattr(scoring, "get_client", lambda: _fake_client(fake))

    sid, q = _start(client, auth, length=1)
    score = _answer(client, auth, sid, q, text=WEAK_ANSWER)["score"]

    assert (score["correctness"], score["depth"], score["communication"]) == (3, 4, 5)
    assert [p["covered"] for p in score["rubric"]][:3] == [True, False, True]
    call = fake.calls[0]
    assert call["fallbacks"] == "default" and call["output_format"] is scoring._Grade
    assert "Level: senior" in call["messages"][0]["content"]


def test_claude_failure_falls_back_to_keyword_scoring(client, auth, monkeypatch):
    err = anthropic.APIConnectionError(request=httpx.Request("POST", "https://api.anthropic.com/v1/messages"))
    monkeypatch.setattr(scoring, "get_client", lambda: _fake_client(_FakeMessages(error=err)))
    sid, q = _start(client, auth, length=1)
    score = _answer(client, auth, sid, q)["score"]
    assert score["correctness"] == 5  # the keyword scorer still recognises a strong answer


def test_claude_out_of_range_scores_are_clamped(monkeypatch):
    grade = scoring._Grade(points=[], correctness=9, depth=-2, communication=4)
    fake = _FakeMessages(SimpleNamespace(parsed_output=grade, stop_reason="end_turn"))
    monkeypatch.setattr(scoring, "get_client", lambda: _fake_client(fake))
    _, c, d, m = scoring.claude_grade("q", [{"point": "p", "keys": ["k"]}], "a", "mid")
    assert (c, d, m) == (5, 0, 4)
