import json
from pathlib import Path

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

load_dotenv()

from llm import generate_json  # noqa: E402  (after load_dotenv so keys are available)
from prompts import SYSTEM_PROMPT  # noqa: E402

DEPARTMENTS = json.loads(Path(__file__).with_name("departments.json").read_text(encoding="utf-8"))
BY_ID = {d["id"]: d for d in DEPARTMENTS}
# Only send what the model needs, keeps the prompt small
PROMPT_DEPTS = [{k: d[k] for k in ("id", "label_en", "authority")} for d in DEPARTMENTS]

app = FastAPI(title="Abhijog API")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])


class DraftRequest(BaseModel):
    text: str = Field(min_length=3, max_length=1500)


@app.get("/health")
def health():
    return {"ok": True}


@app.get("/departments")
def departments():
    return DEPARTMENTS


@app.post("/draft")
def draft(req: DraftRequest):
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
    return data
