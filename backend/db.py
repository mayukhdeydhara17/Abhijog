"""SQLite storage for complaints and their tracking timeline. No user accounts.

SQLite keeps the project zero-setup. On hosts with an ephemeral disk (e.g. Render free tier)
point DATABASE_PATH at a persistent disk, or swap this module for Postgres before going live.
"""
import os
import secrets
import sqlite3
from contextlib import contextmanager
from pathlib import Path

SCHEMA = """
CREATE TABLE IF NOT EXISTS complaints (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  tracking_id TEXT UNIQUE NOT NULL,
  manage_hash TEXT NOT NULL,
  summary TEXT NOT NULL DEFAULT '',
  location TEXT NOT NULL DEFAULT '',
  duration TEXT NOT NULL DEFAULT '',
  department_id TEXT NOT NULL,
  department_name TEXT NOT NULL,
  complaint_bn TEXT NOT NULL DEFAULT '',
  complaint_en TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'drafted',
  contact_name TEXT NOT NULL DEFAULT '',
  contact_email TEXT NOT NULL DEFAULT '',
  sender_ip TEXT NOT NULL DEFAULT '',
  sent_to TEXT NOT NULL DEFAULT '',
  sent_lang TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  sent_at TEXT,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  complaint_id INTEGER NOT NULL REFERENCES complaints(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
"""

_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"  # no 0/O/1/I to avoid read-out mistakes


def db_path() -> str:
    return os.getenv("DATABASE_PATH") or str(Path(__file__).with_name("abhijog_complaints.db"))


@contextmanager
def conn():
    c = sqlite3.connect(db_path(), timeout=15)
    c.row_factory = sqlite3.Row
    c.execute("PRAGMA foreign_keys = ON")
    try:
        yield c
        c.commit()
    except Exception:
        c.rollback()
        raise
    finally:
        c.close()


def init() -> None:
    with conn() as c:
        c.executescript(SCHEMA)


def new_tracking_id(c: sqlite3.Connection) -> str:
    for _ in range(10):
        tid = "ABH-" + "".join(secrets.choice(_ALPHABET) for _ in range(6))
        if not c.execute("SELECT 1 FROM complaints WHERE tracking_id = ?", (tid,)).fetchone():
            return tid
    raise RuntimeError("Could not allocate a tracking id")


def add_event(c: sqlite3.Connection, complaint_id: int, kind: str, note: str = "") -> None:
    c.execute("INSERT INTO events (complaint_id, kind, note) VALUES (?, ?, ?)", (complaint_id, kind, note))
