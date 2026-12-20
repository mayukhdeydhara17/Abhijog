"""Google sign-in (ID token verification) and our own short session tokens (JWT)."""
import os
import time
from typing import Optional

import jwt
from fastapi import Header, HTTPException
from google.auth.transport import requests as g_requests
from google.oauth2 import id_token

import db

SESSION_DAYS = 7


def _secret() -> Optional[str]:
    return os.getenv("JWT_SECRET") or None


def verify_google(credential: str) -> dict:
    """Return the verified Google profile, or raise HTTPException."""
    client_id = os.getenv("GOOGLE_CLIENT_ID")
    if not client_id:
        raise HTTPException(503, "Google sign-in is not configured on the server.")
    try:
        info = id_token.verify_oauth2_token(credential, g_requests.Request(), client_id)
    except ValueError:
        raise HTTPException(401, "Google sign-in could not be verified. Please try again.")
    if not info.get("email") or not info.get("email_verified"):
        raise HTTPException(401, "Your Google email address is not verified.")
    return info


def upsert_user(info: dict) -> dict:
    with db.conn() as c:
        c.execute(
            """INSERT INTO users (google_sub, email, name, picture) VALUES (?, ?, ?, ?)
               ON CONFLICT(google_sub) DO UPDATE SET email = excluded.email,
                 name = excluded.name, picture = excluded.picture""",
            (info["sub"], info["email"], info.get("name", ""), info.get("picture", "")),
        )
        row = c.execute("SELECT * FROM users WHERE google_sub = ?", (info["sub"],)).fetchone()
    return dict(row)


def issue_token(user_id: int) -> str:
    secret = _secret()
    if not secret:
        raise HTTPException(503, "Server is missing JWT_SECRET.")
    now = int(time.time())
    return jwt.encode({"sub": str(user_id), "iat": now, "exp": now + SESSION_DAYS * 86400}, secret, algorithm="HS256")


def public_user(u: dict) -> dict:
    return {"id": u["id"], "email": u["email"], "name": u["name"], "picture": u["picture"]}


def optional_user(authorization: Optional[str] = Header(default=None)) -> Optional[dict]:
    if not authorization or not authorization.lower().startswith("bearer "):
        return None
    secret = _secret()
    if not secret:
        return None
    try:
        payload = jwt.decode(authorization[7:].strip(), secret, algorithms=["HS256"])
        uid = int(payload["sub"])
    except (jwt.PyJWTError, KeyError, ValueError):
        return None
    with db.conn() as c:
        row = c.execute("SELECT * FROM users WHERE id = ?", (uid,)).fetchone()
    return dict(row) if row else None


def require_user(authorization: Optional[str] = Header(default=None)) -> dict:
    user = optional_user(authorization)
    if not user:
        raise HTTPException(401, "Please sign in with Google to continue.")
    return user
