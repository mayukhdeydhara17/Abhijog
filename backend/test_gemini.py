import os
import requests
from dotenv import load_dotenv

load_dotenv()

key = os.getenv("GEMINI_API_KEY")
model = os.getenv("GEMINI_MODEL", "gemini-3.5-flash")

url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"

payload = {
    "contents": [
        {
            "parts": [{"text": "Reply with exactly: Gemini working"}]
        }
    ]
}

try:
    response = requests.post(
        url,
        headers={"x-goog-api-key": key},
        json=payload,
        timeout=90
    )

    print("HTTP STATUS:", response.status_code)
    print("RESPONSE:", response.text[:2000])

except requests.exceptions.RequestException as e:
    print("REQUEST ERROR:", repr(e))