# Abhijog (অভিযোগ)

Describe a civic problem in one Bengali sentence. Abhijog finds the right Kolkata authority and writes a ready-to-send complaint in Bengali and English.

## Structure
```
abhijog/
  backend/    FastAPI + LLM (Gemini, Groq fallback)
  frontend/   React + Vite
```

## Run locally
Backend:
```
cd backend
python -m venv .venv && source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env        # then paste your API keys
uvicorn main:app --reload
```
Open http://127.0.0.1:8000/docs to test POST /draft.

Frontend:
```
cd frontend
npm install
cp .env.example .env        # VITE_API_URL=http://127.0.0.1:8000
npm run dev
```

## Deploy
- Backend: Render Web Service, root `backend`, build `pip install -r requirements.txt`, start `uvicorn main:app --host 0.0.0.0 --port $PORT`. Add env vars from `.env.example`.
- Frontend: Vercel, root `frontend`, add `VITE_API_URL` = your Render URL.

## Before the demo
Every `contact` value in `backend/departments.json` says VERIFY. Replace each with the official helpline or portal.
