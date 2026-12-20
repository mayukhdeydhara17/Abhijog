"""Offline tests for tracking and auto-send. Gemini and SMTP are mocked.
Run:  pytest -q test_api.py
"""
import os
import tempfile

_tmp = tempfile.mkdtemp()
os.environ.update(
    DATABASE_PATH=os.path.join(_tmp, "t.db"), SMTP_HOST="smtp.test", SMTP_USER="bot@test.dev",
    SMTP_PASSWORD="pw", DEMO_EMAIL_TO="inbox@test.dev",
)

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

import main  # noqa: E402

client = TestClient(main.app)
SENT = []
FAKE_LLM = {
    "is_complaint": True, "department_id": "streetlight", "issue_summary": "Broken streetlight",
    "location": "Park Street", "duration": "3 days",
    "complaint_bn": "বাংলা চিঠি", "complaint_en": "English letter", "tips": ["Take a photo"],
}
WHO = {"name": "Asha Roy", "email": "asha@example.com"}


@pytest.fixture(autouse=True)
def mocks(monkeypatch):
    SENT.clear()
    main._hits.clear()
    with main.db.conn() as c:  # earlier tests' sends must not count toward this test's daily limits
        c.execute("UPDATE complaints SET sent_at = NULL")
    monkeypatch.setattr(main, "generate_json", lambda s, u: dict(FAKE_LLM))
    monkeypatch.setattr(main.mailer, "send", lambda **kw: SENT.append(kw))


def draft():
    r = client.post("/draft", json={"text": "streetlight broken"})
    assert r.status_code == 200, r.text
    return r.json()


def hdr(d):
    return {"X-Manage-Key": d["manage_key"]}


def test_draft_saves_with_tracking_id_and_key():
    d = draft()
    assert d["tracking_id"].startswith("ABH-") and d["status"] == "drafted" and d["can_send"] and d["manage_key"]
    assert d["send_to"] == "Test inbox (demo mode)"


def test_public_lookup_hides_private_data():
    d = draft()
    r = client.get(f"/track/{d['tracking_id'].lower()}")  # case-insensitive
    assert r.status_code == 200
    body = r.json()
    assert body["summary"] == "Broken streetlight" and body["status"] == "drafted"
    for secret in ("complaint_en", "complaint_bn", "manage_key", "manage_hash", "contact_email", "location", "send_to"):
        assert secret not in body
    assert client.get("/track/ABH-ZZZZZZ").status_code == 404
    assert client.get("/track/nonsense").status_code == 422


def test_batch_lookup():
    a, b = draft(), draft()
    r = client.post("/track/batch", json={"ids": [a["tracking_id"], b["tracking_id"], "ABH-ZZZZZZ", "bad"]})
    assert [x["tracking_id"] for x in r.json()] == [a["tracking_id"], b["tracking_id"]]


def test_owner_actions_need_the_key():
    d = draft()
    tid = d["tracking_id"]
    assert client.get(f"/complaints/{tid}").status_code == 404
    assert client.get(f"/complaints/{tid}", headers={"X-Manage-Key": "wrong"}).status_code == 404
    assert client.post(f"/complaints/{tid}/send", json={"lang": "en", **WHO}, headers={"X-Manage-Key": "wrong"}).status_code == 404
    assert client.get(f"/complaints/{tid}", headers=hdr(d)).json()["complaint_en"] == "English letter"
    assert SENT == []


def test_full_flow_and_timeline():
    d = draft()
    tid, h = d["tracking_id"], hdr(d)
    s = client.post(f"/complaints/{tid}/send", json={"lang": "both", **WHO}, headers=h)
    assert s.status_code == 200 and s.json()["status"] == "sent"
    mail = SENT[0]
    assert mail["to"] == "inbox@test.dev" and mail["reply_to"] == "asha@example.com"
    assert tid in mail["subject"] and "English letter" in mail["body"] and "বাংলা" in mail["body"]

    assert client.post(f"/complaints/{tid}/send", json={"lang": "en", **WHO}, headers=h).status_code == 409
    assert len(SENT) == 1  # no double send

    client.post(f"/complaints/{tid}/status", json={"status": "acknowledged", "note": "Officer called"}, headers=h)
    client.post(f"/complaints/{tid}/status", json={"status": "resolved"}, headers=h)
    assert client.post(f"/complaints/{tid}/status", json={"status": "acknowledged"}, headers=h).status_code == 409

    pub = client.get(f"/track/{tid}").json()
    assert pub["status"] == "resolved"
    assert [e["kind"] for e in pub["events"]] == ["drafted", "sent", "acknowledged", "resolved"]
    assert all("note" not in e for e in pub["events"])  # private notes never public
    own = client.get(f"/complaints/{tid}", headers=h).json()
    assert own["events"][2]["note"] == "Officer called"


def test_cannot_skip_sending():
    d = draft()
    r = client.post(f"/complaints/{d['tracking_id']}/status", json={"status": "resolved"}, headers=hdr(d))
    assert r.status_code == 409


def test_bad_email_rejected():
    d = draft()
    r = client.post(f"/complaints/{d['tracking_id']}/send", json={"lang": "en", "name": "A", "email": "not-an-email"}, headers=hdr(d))
    assert r.status_code == 422 and SENT == []


def test_failure_rolls_back_and_limit(monkeypatch):
    monkeypatch.setattr(main, "SEND_LIMIT_PER_DAY", 2)
    ds = [draft() for _ in range(3)]

    def boom(**kw):
        raise OSError("smtp down")
    monkeypatch.setattr(main.mailer, "send", boom)
    t0 = ds[0]["tracking_id"]
    assert client.post(f"/complaints/{t0}/send", json={"lang": "en", **WHO}, headers=hdr(ds[0])).status_code == 502
    assert client.get(f"/complaints/{t0}", headers=hdr(ds[0])).json()["status"] == "drafted"  # can retry

    monkeypatch.setattr(main.mailer, "send", lambda **kw: SENT.append(kw))
    codes = [client.post(f"/complaints/{d['tracking_id']}/send", json={"lang": "en", **WHO}, headers=hdr(d)).status_code for d in ds]
    assert codes == [200, 200, 429]


def test_no_verified_email_blocks_send(monkeypatch):
    monkeypatch.delenv("DEMO_EMAIL_TO")
    d = draft()
    assert d["can_send"] is False
    assert client.post(f"/complaints/{d['tracking_id']}/send", json={"lang": "en", **WHO}, headers=hdr(d)).status_code == 422
    assert SENT == []


def test_draft_rate_limit(monkeypatch):
    monkeypatch.setattr(main, "DRAFT_LIMIT_PER_HOUR", 2)
    assert [client.post("/draft", json={"text": "light broken"}).status_code for _ in range(3)] == [200, 200, 429]
