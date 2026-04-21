"""
FastAPI Backend for AI Chatbot — Hugging Face Inference API
============================================================
Endpoints:
  POST /chat  — accepts { message, history } and returns model reply.
"""

import os
import asyncio
from typing import List, Optional

import requests
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

# ──────────────────────────────────────────────
# 1. Load API token / model from backend/.env
# ──────────────────────────────────────────────
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
ENV_PATH = os.path.join(BASE_DIR, ".env")
load_dotenv(dotenv_path=ENV_PATH)

HF_API_TOKEN = os.getenv("HUGGINGFACE_API_TOKEN", "").strip()
HF_MODEL = os.getenv("HUGGINGFACE_MODEL", "").strip()
HF_API_URL = os.getenv("HUGGINGFACE_API_URL", "").strip()
MODEL_ID = "HuggingFaceH4/zephyr-7b-beta"

DEFAULT_MODELS = [
    "HuggingFaceH4/zephyr-7b-beta",
    "microsoft/Phi-3-mini-4k-instruct",
    "meta-llama/Llama-3.2-1B-Instruct",
    "tiiuae/falcon-7b-instruct",
]

if not HF_API_TOKEN:
    print("\n⚠️  WARNING: No Hugging Face token found!")
    print("   Set HUGGINGFACE_API_TOKEN in backend/.env\n")

# ──────────────────────────────────────────────
# 2. FastAPI app + CORS
# ──────────────────────────────────────────────
app = FastAPI(title="AI Chatbot Backend", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ──────────────────────────────────────────────
# 3. Request / Response schemas
# ──────────────────────────────────────────────
class HistoryItem(BaseModel):
    role: str  # "user" or "model"
    content: str


class ChatRequest(BaseModel):
    message: str
    history: Optional[List[HistoryItem]] = []


class ChatResponse(BaseModel):
    reply: str


def _build_prompt(req: ChatRequest) -> str:
    parts = [
        "You are kasshit bot, a helpful and concise AI assistant.",
        "Conversation:",
    ]
    for item in req.history or []:
        speaker = "User" if item.role == "user" else "Assistant"
        parts.append(f"{speaker}: {item.content}")
    parts.append(f"User: {req.message}")
    parts.append("Assistant:")
    return "\n".join(parts)


def _call_huggingface(prompt: str) -> str:
    if not HF_API_TOKEN:
        raise HTTPException(
            status_code=500,
            detail="Missing HUGGINGFACE_API_TOKEN in backend/.env",
        )

    headers = {"Authorization": f"Bearer {HF_API_TOKEN}"}
    models_to_try = [HF_MODEL] if HF_MODEL else [MODEL_ID]
    for m in DEFAULT_MODELS:
        if m not in models_to_try:
            models_to_try.append(m)

    last_error_text = ""
    response = None

    for model_id in models_to_try:
        chat_url = "https://router.huggingface.co/v1/chat/completions"
        chat_payload = {
            "model": model_id,
            "messages": [
                {"role": "system", "content": "You are kasshit bot, a helpful and concise AI assistant."},
                {"role": "user", "content": prompt},
            ],
            "max_tokens": 350,
            "temperature": 0.7,
        }
        current = requests.post(chat_url, headers=headers, json=chat_payload, timeout=90)
        if current.status_code < 400:
            response = current
            break

        last_error_text = current.text or last_error_text
        # fallback for classic inference route when chat route unsupported
        legacy_payload = {
            "inputs": prompt,
            "parameters": {
                "max_new_tokens": 350,
                "temperature": 0.7,
                "return_full_text": False,
            },
            "options": {"wait_for_model": True},
        }
        legacy_urls = []
        for url in [
            HF_API_URL if HF_API_URL else "",
            f"https://api-inference.huggingface.co/models/{model_id}",
            f"https://router.huggingface.co/hf-inference/models/{model_id}",
        ]:
            if url and url not in legacy_urls:
                legacy_urls.append(url)

        for url in legacy_urls:
            legacy_res = requests.post(url, headers=headers, json=legacy_payload, timeout=90)
            if legacy_res.status_code < 400:
                response = legacy_res
                break
            last_error_text = legacy_res.text or last_error_text

        if response is not None:
            break

    if response is None:
        raise HTTPException(
            status_code=502,
            detail=f"Hugging Face API route/model failed on all attempts: {last_error_text}",
        )

    if response.status_code == 401:
        raise HTTPException(status_code=401, detail="Invalid Hugging Face API token.")
    if response.status_code == 429:
        raise HTTPException(
            status_code=429,
            detail="Hugging Face rate limit reached. Please wait and retry.",
        )
    if response.status_code >= 400:
        raise HTTPException(
            status_code=response.status_code,
            detail=f"Hugging Face API error: {response.text}",
        )

    data = response.json()

    if isinstance(data, dict):
        choices = data.get("choices")
        if isinstance(choices, list) and choices:
            message = choices[0].get("message", {})
            content = str(message.get("content", "")).strip()
            if content:
                return content

    if isinstance(data, list) and data and isinstance(data[0], dict):
        generated = data[0].get("generated_text", "").strip()
        if generated:
            return generated

    if isinstance(data, dict) and "generated_text" in data:
        generated = str(data["generated_text"]).strip()
        if generated:
            return generated

    raise HTTPException(status_code=500, detail="Empty response from Hugging Face model.")


# ──────────────────────────────────────────────
# 4. /chat endpoint
# ──────────────────────────────────────────────
@app.post("/chat", response_model=ChatResponse)
async def chat(req: ChatRequest):
    try:
        prompt = _build_prompt(req)
        reply = await asyncio.to_thread(_call_huggingface, prompt)
        return ChatResponse(reply=reply)
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# ──────────────────────────────────────────────
# 6. Health check
# ──────────────────────────────────────────────
@app.get("/")
async def root():
    return {"status": "ok", "message": "AI Chatbot backend is running"}


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("main:app", host="127.0.0.1", port=8000, reload=True)
