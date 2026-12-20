"""Send complaint emails over plain SMTP (Gmail app password, Brevo, SendGrid SMTP, Zoho, ...)."""
import os
import smtplib
import ssl
from email.message import EmailMessage
from email.utils import formataddr


def configured() -> bool:
    return all(os.getenv(k) for k in ("SMTP_HOST", "SMTP_USER", "SMTP_PASSWORD"))


def _clean(s: str) -> str:
    return " ".join(str(s).split())  # no newlines: blocks header injection


def send(*, to: str, subject: str, body: str, reply_to: str, from_name: str) -> None:
    host = os.environ["SMTP_HOST"]
    port = int(os.getenv("SMTP_PORT", "587"))
    user = os.environ["SMTP_USER"]
    password = os.environ["SMTP_PASSWORD"]
    sender = os.getenv("SMTP_FROM") or user

    msg = EmailMessage()
    msg["From"] = formataddr((_clean(from_name), sender))
    msg["To"] = to
    msg["Reply-To"] = reply_to
    msg["Subject"] = _clean(subject)[:200]
    msg.set_content(body)  # UTF-8, so Bengali is fine

    ctx = ssl.create_default_context()
    if port == 465:
        with smtplib.SMTP_SSL(host, port, timeout=30, context=ctx) as s:
            s.login(user, password)
            s.send_message(msg)
    else:
        with smtplib.SMTP(host, port, timeout=30) as s:
            s.starttls(context=ctx)
            s.login(user, password)
            s.send_message(msg)
