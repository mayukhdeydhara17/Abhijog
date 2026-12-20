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

## Deployment

- Backend: Render
- Frontend: Vercel
- Configure `VITE_API_URL` with your deployed backend URL.

## Before the demo

Verify the official contact details in `backend/departments.json` before presenting them as confirmed.