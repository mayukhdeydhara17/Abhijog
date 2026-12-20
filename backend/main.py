import hashlib
import hmac
import json
import os
import re
import secrets
import time
from collections import defaultdict, deque
from pathlib import Path
from typing import Literal, Optional

from dotenv import load_dotenv
from fastapi import FastAPI, Header, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

load_dotenv()

import db  # noqa: E402  (after load_dotenv so env vars are available)
import mailer  # noqa: E402
from llm import generate_json  # noqa: E402
from prompts import SYSTEM_PROMPT  # noqa: E402

DEPARTMENTS = json.loads(Path(__file__).with_name("departments.json").read_text(encoding="utf-8"))
BY_ID = {d["id"]: d for d in DEPARTMENTS}
# Only send what the model needs, keeps the prompt small
PROMPT_DEPTS = [{k: d[k] for k in ("id", "label_en", "authority")} for d in DEPARTMENTS]

EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
TID_RE = re.compile(r"^ABH-[A-Z0-9]{6}$")
PUBLIC_KINDS = {"drafted", "sent", "acknowledged", "resolved"}  # what a stranger with the ID may see

SEND_LIMIT_PER_DAY = int(os.getenv("SEND_LIMIT_PER_DAY", "5"))          # per IP or per email
GLOBAL_SEND_LIMIT_PER_DAY = int(os.getenv("GLOBAL_SEND_LIMIT_PER_DAY", "200"))  # protects the SMTP quota
DRAFT_LIMIT_PER_HOUR = int(os.getenv("DRAFT_LIMIT_PER_HOUR", "30"))     # per IP, protects the AI quota
LOOKUP_LIMIT_PER_MIN = int(os.getenv("LOOKUP_LIMIT_PER_MIN", "60"))     # per IP, slows ID guessing

app = FastAPI(title="Abhijog API")
_origins = [o.strip() for o in os.getenv("FRONTEND_ORIGINS", "*").split(",") if o.strip()]
app.add_middleware(CORSMiddleware, allow_origins=_origins, allow_methods=["*"], allow_headers=["*"])
db.init()


# ---------- helpers ----------

_hits: dict = defaultdict(deque)


def _limit(bucket: str, ip: str, limit: int, window: int, msg: str) -> None:
    """Tiny in-memory rate limiter (resets on restart; fine for one server instance)."""
    now = time.time()
    if len(_hits) > 10000:
        _hits.clear()
    q = _hits[(bucket, ip)]
    while q and q[0] < now - window:
        q.popleft()
    if len(q) >= limit:
        raise HTTPException(429, msg)
    q.append(now)


def _ip(request: Request) -> str:
    fwd = request.headers.get("x-forwarded-for", "")
    return fwd.split(",")[0].strip() or (request.client.host if request.client else "unknown")


def _hash(key: str) -> str:
    return hashlib.sha256(key.encode()).hexdigest()


def _demo_address() -> str:
    demo = (os.getenv("DEMO_EMAIL_TO") or "").strip()
    return demo if EMAIL_RE.match(demo) else ""


def _recipient(dept: dict) -> str:
    """Where the email really goes: the demo inbox if set, else the department's verified address."""
    demo = _demo_address()
    if demo:
        return demo
    addr = (dept.get("email") or "").strip()
    return addr if EMAIL_RE.match(addr) else ""


def _send_info(dept: dict) -> tuple[bool, str]:
    to = _recipient(dept)
    ok = bool(to) and mailer.configured()
    label = "Test inbox (demo mode)" if _demo_address() else to
    return ok, label


def _iso(ts: Optional[str]) -> Optional[str]:
    return ts.replace(" ", "T") + "Z" if ts else None


def _events(c, cid: int):
    return c.execute("SELECT kind, note, created_at FROM events WHERE complaint_id = ? ORDER BY id", (cid,)).fetchall()


def _public(row, events) -> dict:
    """What anyone holding the tracking ID can read. No letter text, no notes, no contact details."""
    return {
        "tracking_id": row["tracking_id"],
        "summary": row["summary"],
        "department_name": row["department_name"],
        "status": "sent" if row["status"] == "sending" else row["status"],
        "created_at": _iso(row["created_at"]),
        "sent_at": _iso(row["sent_at"]),
        "updated_at": _iso(row["updated_at"]),
        "events": [{"kind": e["kind"], "created_at": _iso(e["created_at"])} for e in events if e["kind"] in PUBLIC_KINDS],
    }


def _private(row, events) -> dict:
    dept = BY_ID.get(row["department_id"], BY_ID["other"])
    ok, label = _send_info(dept)
    out = _public(row, events)
    out.update(
        status=row["status"],
        location=row["location"],
        complaint_bn=row["complaint_bn"],
        complaint_en=row["complaint_en"],
        can_send=ok and row["status"] == "drafted",
        send_to=label,
        events=[{"kind": e["kind"], "note": e["note"], "created_at": _iso(e["created_at"])} for e in events],
    )
    return out


def _norm_tid(tid: str) -> str:
    tid = tid.strip().upper()
    if not TID_RE.match(tid):
        raise HTTPException(422, "Tracking IDs look like ABH-7K2M9Q.")
    return tid


def _owned(c, tid: str, key: Optional[str]):
    """Load a complaint only if the private key matches. Same error for 'missing' and 'wrong key'."""
    row = c.execute("SELECT * FROM complaints WHERE tracking_id = ?", (_norm_tid(tid),)).fetchone()
    if not row or not key or not hmac.compare_digest(row["manage_hash"], _hash(key)):
        raise HTTPException(404, "Complaint not found, or this device doesn't hold its key.")
    return row


def _compose(row, name: str, email: str, lang: str) -> tuple[str, str]:
    parts = []
    if lang in ("en", "both"):
        parts.append(row["complaint_en"])
    if lang in ("bn", "both"):
        parts.append(row["complaint_bn"])
    letters = ("\n\n" + "-" * 40 + "\n\n").join(p.strip() for p in parts if p.strip())
    footer = (
        "\n\n" + "-" * 40 + "\n"
        f"Complainant: {name} <{email}>\n"
        f"Tracking ID: {row['tracking_id']}\n"
        "Please reply to this email to reach the complainant directly.\n"
        "Sent via Abhijog, a citizen complaint assistant."
    )
    subject = f"Civic complaint: {row['summary'] or row['department_name']} [{row['tracking_id']}]"
    return subject, letters + footer


# ---------- models ----------

class DraftRequest(BaseModel):
    text: str = Field(min_length=3, max_length=1500)


class SendRequest(BaseModel):
    lang: Literal["bn", "en", "both"] = "both"
    name: str = Field(min_length=1, max_length=80)
    email: str = Field(min_length=5, max_length=120)


class StatusRequest(BaseModel):
    status: Literal["acknowledged", "resolved"]
    note: str = Field(default="", max_length=500)


class BatchRequest(BaseModel):
    ids: list[str] = Field(max_length=50)


# ---------- public ----------

@app.get("/health")
def health():
    return {"ok": True}


@app.get("/departments")
def departments():
    return DEPARTMENTS


@app.get("/track/{tracking_id}")
def track(tracking_id: str, request: Request):
    _limit("lookup", _ip(request), LOOKUP_LIMIT_PER_MIN, 60, "Too many lookups. Please wait a minute.")
    tid = _norm_tid(tracking_id)
    with db.conn() as c:
        row = c.execute("SELECT * FROM complaints WHERE tracking_id = ?", (tid,)).fetchone()
        if not row:
            raise HTTPException(404, "No complaint found with that tracking ID. Check the ID and try again.")
        return _public(row, _events(c, row["id"]))


@app.post("/track/batch")
def track_batch(req: BatchRequest, request: Request):
    _limit("lookup", _ip(request), LOOKUP_LIMIT_PER_MIN, 60, "Too many lookups. Please wait a minute.")
    ids = [i.strip().upper() for i in req.ids if TID_RE.match(i.strip().upper())]
    out = []
    with db.conn() as c:
        for tid in ids:
            row = c.execute("SELECT * FROM complaints WHERE tracking_id = ?", (tid,)).fetchone()
            if row:
                out.append(_public(row, _events(c, row["id"])))
    return out


# ---------- drafting ----------

@app.post("/draft")
def draft(req: DraftRequest, request: Request):
    _limit("draft", _ip(request), DRAFT_LIMIT_PER_HOUR, 3600, "Too many drafts from this network. Please try again later.")
    user_msg = f"DEPARTMENTS:\n{json.dumps(PROMPT_DEPTS, ensure_ascii=False)}\n\nCITIZEN MESSAGE:\n{req.text.strip()}"
    try:
        data = generate_json(SYSTEM_PROMPT, user_msg)
    except RuntimeError as e:
        print("LLM ERROR:", e)
        raise HTTPException(status_code=502, detail="The AI service is busy. Please try again in a moment.")

    if not data.get("is_complaint", True):
        raise HTTPException(status_code=422, detail="Please describe a civic problem, for example a broken streetlight or a flooded road.")

    dept = BY_ID.get(data.get("department_id"), BY_ID["other"])
    data["department_id"] = dept["id"]
    data["department"] = dept
    data.setdefault("tips", [])
    for k in ("issue_summary", "location", "duration", "complaint_bn", "complaint_en"):
        data[k] = str(data.get(k) or "")

    ok, label = _send_info(dept)
    key = secrets.token_urlsafe(18)  # private key: shown once, kept in the browser, only its hash is stored
    with db.conn() as c:
        tid = db.new_tracking_id(c)
        cur = c.execute(
            """INSERT INTO complaints (tracking_id, manage_hash, summary, location, duration,
               department_id, department_name, complaint_bn, complaint_en)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            (tid, _hash(key), data["issue_summary"][:300], data["location"][:200], data["duration"][:100],
             dept["id"], dept["authority"], data["complaint_bn"], data["complaint_en"]),
        )
        db.add_event(c, cur.lastrowid, "drafted", "Letter drafted")
    data.update(tracking_id=tid, manage_key=key, status="drafted", can_send=ok, send_to=label)
    return data


# ---------- owner actions (need the private key from the device that drafted it) ----------

@app.get("/complaints/{tracking_id}")
def get_complaint(tracking_id: str, x_manage_key: Optional[str] = Header(default=None)):
    with db.conn() as c:
        row = _owned(c, tracking_id, x_manage_key)
        return _private(row, _events(c, row["id"]))


@app.post("/complaints/{tracking_id}/status")
def update_status(tracking_id: str, req: StatusRequest, x_manage_key: Optional[str] = Header(default=None)):
    allowed = {"sent": {"acknowledged", "resolved"}, "acknowledged": {"resolved"}}
    with db.conn() as c:
        row = _owned(c, tracking_id, x_manage_key)
        if req.status not in allowed.get(row["status"], set()):
            raise HTTPException(409, "This complaint can't move to that status yet.")
        c.execute("UPDATE complaints SET status = ?, updated_at = datetime('now') WHERE id = ?", (req.status, row["id"]))
        db.add_event(c, row["id"], req.status, req.note.strip())
        row = _owned(c, tracking_id, x_manage_key)
        return _private(row, _events(c, row["id"]))


@app.post("/complaints/{tracking_id}/send")
def send_complaint(tracking_id: str, req: SendRequest, request: Request, x_manage_key: Optional[str] = Header(default=None)):
    name = " ".join(req.name.split())
    email = req.email.strip()
    if not EMAIL_RE.match(email):
        raise HTTPException(422, "Please enter a valid email address so the department can reply to you.")
    ip = _ip(request)

    with db.conn() as c:
        row = _owned(c, tracking_id, x_manage_key)
        dept = BY_ID.get(row["department_id"], BY_ID["other"])
        to = _recipient(dept)
        if not mailer.configured():
            raise HTTPException(503, "Email sending is not set up on the server yet.")
        if not to:
            raise HTTPException(422, "This department has no verified email address yet. Use 'Send by email' instead.")
        recent = "sent_at > datetime('now', '-1 day')"
        mine = c.execute(f"SELECT COUNT(*) FROM complaints WHERE {recent} AND (sender_ip = ? OR lower(contact_email) = ?)",
                         (ip, email.lower())).fetchone()[0]
        if mine >= SEND_LIMIT_PER_DAY:
            raise HTTPException(429, f"Daily sending limit reached ({SEND_LIMIT_PER_DAY}). Please try again tomorrow.")
        total = c.execute(f"SELECT COUNT(*) FROM complaints WHERE {recent}").fetchone()[0]
        if total >= GLOBAL_SEND_LIMIT_PER_DAY:
            raise HTTPException(429, "The service has reached today's sending limit. Please try again tomorrow.")
        # Claim atomically so a double click can't send twice (a stuck 'sending' claim expires after 5 min).
        claimed = c.execute(
            """UPDATE complaints SET status = 'sending', contact_name = ?, contact_email = ?, sender_ip = ?,
               updated_at = datetime('now')
               WHERE id = ? AND (status = 'drafted' OR (status = 'sending' AND updated_at < datetime('now', '-5 minutes')))""",
            (name, email, ip, row["id"]),
        ).rowcount
        if not claimed:
            raise HTTPException(409, "This complaint has already been sent.")
        cid = row["id"]

    subject, body = _compose(row, name, email, req.lang)
    try:
        mailer.send(to=to, subject=subject, body=body, reply_to=email, from_name=f"{name} via Abhijog")
    except Exception as e:  # SMTP down, bad credentials, rejected recipient...
        print("MAIL ERROR:", repr(e))
        with db.conn() as c:
            c.execute("UPDATE complaints SET status = 'drafted', sender_ip = '', updated_at = datetime('now') WHERE id = ?", (cid,))
            db.add_event(c, cid, "send_failed", "Email could not be delivered. You can try again.")
        raise HTTPException(502, "Could not send the email right now. Please try again in a moment.")

    with db.conn() as c:
        c.execute(
            """UPDATE complaints SET status = 'sent', sent_at = datetime('now'), updated_at = datetime('now'),
               sent_to = ?, sent_lang = ? WHERE id = ?""",
            (to, req.lang, cid),
        )
        db.add_event(c, cid, "sent", f"Emailed to {dept['authority']}")
        row = _owned(c, tracking_id, x_manage_key)
        return _private(row, _events(c, cid))
