
import json
import os
import requests

TIMEOUT = 90


def _gemini(system: str, user: str) -> str:
    key = os.getenv("GEMINI_API_KEY")
    if not key:
        raise RuntimeError("GEMINI_API_KEY missing")

    model = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite")

    url = (
        f"https://generativelanguage.googleapis.com/"
        f"v1beta/models/{model}:generateContent"
    )

    body = {
        "systemInstruction": {
            "parts": [{"text": system}]
        },
        "contents": [
            {
                "role": "user",
                "parts": [{"text": user}]
            }
        ],
        "generationConfig": {
            "responseMimeType": "application/json",
            "temperature": 0.3
        }
    }

    response = requests.post(
        url,
        headers={"x-goog-api-key": key},
        json=body,
        timeout=TIMEOUT
    )

    response.raise_for_status()

    data = response.json()

    return data["candidates"][0]["content"]["parts"][0]["text"]


def generate_json(system: str, user: str) -> dict:
    """Generate structured JSON using Gemini."""

    try:
        raw = _gemini(system, user).strip()

        raw = raw.removeprefix("```json")
        raw = raw.removeprefix("```")
        raw = raw.removesuffix("```").strip()

        return json.loads(raw)

    except Exception as error:
        raise RuntimeError(f"Gemini API error: {error}") from error
