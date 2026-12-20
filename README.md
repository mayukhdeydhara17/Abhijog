# Abhijog (অভিযোগ)

Describe a civic problem in one Bengali sentence. Abhijog finds the right Kolkata authority and writes a ready-to-send complaint in Bengali and English.

## Structure
```text
abhijog/
  backend/    FastAPI + Gemini AI
  frontend/   React + Vite
```

## Run locally

### Backend
```powershell
cd backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env
uvicorn main:app --reload
```

Open http://127.0.0.1:8000/docs to test the API.

### Frontend
```powershell
cd frontend
npm install
copy .env.example .env
npm run dev
```

## AI Configuration

Add your Gemini API key and model to `backend/.env`:

```env
GEMINI_API_KEY=your_api_key
GEMINI_MODEL=gemini-3.5-flash-lite
```

Never commit your `.env` file.

## Tracking and auto-send (no login)

There are no accounts. Every drafted complaint gets a tracking ID like `ABH-7K2M9Q`.

- **Track a complaint** page: type any tracking ID to read its public record (status and timeline).
  It shows the department, a one-line summary and dates, but never the letter, your name, your email or your notes.
- The same page lists the complaints drafted **on this device**, with live status.
- **Send to department**: after reading the letter, the user enters their name and email, confirms, and the server emails
  the department. The user's email is set as `Reply-To`, so the department's reply lands in their own inbox.
- Statuses: Drafted, Sent, Acknowledged, Resolved. Only the device that drafted a complaint can send it or mark
  progress, because each draft returns a private key that the browser keeps. Clearing browser data loses that power
  (the public record stays readable by ID).

### One-time setup

1. **Email (SMTP).** Fill `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD` in `backend/.env`.
   For Gmail use `smtp.gmail.com`, port 587 and an App Password (needs 2-step verification).
2. **Department addresses.** Fill the `email` field in `backend/departments.json` only with addresses verified from the
   official KMC / CESC / Kolkata Police sites. A department with an empty `email` cannot be auto-sent.

### Demo mode (use this until step 2 is done)

Set `DEMO_EMAIL_TO=you@example.com`. While it is set, every complaint goes to that inbox instead of the real department,
and the UI says "Test inbox (demo mode)". Remove it to go live.

### Safeguards (there is no login, so these matter)

- The server sends the saved letter; the client can only choose the language, so the app can't email arbitrary text.
- One send per complaint (atomic claim). Limits: `SEND_LIMIT_PER_DAY` per IP or email, `GLOBAL_SEND_LIMIT_PER_DAY` overall,
  `DRAFT_LIMIT_PER_HOUR` per IP for the AI, `LOOKUP_LIMIT_PER_MIN` per IP for tracking lookups.
- Failed sends roll back to Drafted so the user can retry. The email is not verified, so only `Reply-To` is set (no Cc to a stranger).
- Limits are in memory and per server instance. Behind a proxy the app reads `X-Forwarded-For`.

### Tests

```powershell
cd backend
pip install pytest httpx
pytest -q test_api.py
```

### Database

SQLite (`abhijog_complaints.db`, created on first start). Free hosts such as Render wipe the disk on redeploy, so set
`DATABASE_PATH` to a persistent disk or move `db.py` to Postgres before real users rely on it.

## Deployment

- Backend: Render
- Frontend: Vercel
- Configure `VITE_API_URL` with your deployed backend URL.

## Before the demo

Verify the official contact details in `backend/departments.json` before presenting them as confirmed.
Rotate any API key that was ever shared in a zip or chat.