
import os, base64, json
from typing import Optional
import httpx
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

APP_DIR = os.path.dirname(os.path.abspath(__file__))
FRONTEND_DIR = os.path.abspath(os.path.join(APP_DIR, "..", "frontend"))

app = FastAPI(title="PhytoSense Tamil Farmer AI", version="1.0.0")
app.add_middleware(
    CORSMiddleware, allow_origins=["*"], allow_credentials=False,
    allow_methods=["*"], allow_headers=["*"]
)

class ChatRequest(BaseModel):
    message: str
    language: str = "auto"
    crop: Optional[str] = ""
    location: Optional[str] = ""
    context: Optional[dict] = None

class PlantRequest(BaseModel):
    image_data: str
    crop: Optional[str] = ""
    language: str = "auto"
    location: Optional[str] = ""

class WeatherRequest(BaseModel):
    latitude: float
    longitude: float

def api_config():
    # Works with OpenAI-compatible providers: OpenAI, NVIDIA NIM, Groq,
    # OpenRouter, Together, local vLLM/LM Studio, etc.
    return {
        "key": os.getenv("AI_API_KEY", ""),
        "base": os.getenv("AI_BASE_URL", "https://api.openai.com/v1").rstrip("/"),
        "model": os.getenv("AI_MODEL", "gpt-4o-mini"),
    }

SYSTEM_PROMPT = """
You are PhytoSense, a careful agricultural field assistant for Tamil Nadu farmers.
Answer in the user's requested language (Tamil or English); if auto, match the user's language.
Use simple, practical language, short steps, locally relevant units, and explain uncertainty.
Help with crop selection, soil, irrigation, pests, diseases, nutrients, harvest, post-harvest,
market planning, weather interpretation and sustainable farming.

For traditional Tamil/Siddha/folk plant-based practices:
- Clearly label them as traditional practices, not proven cures.
- Never claim they cure a crop disease or replace diagnosis.
- Do not recommend toxic, banned, highly concentrated, or unsafe preparations.
- Give only low-risk, general practices and advise a small patch test before field-wide use.
- For serious outbreaks, recommend the local Agriculture Department/KVK/TNAU expert.
For pesticides/fertilizers, avoid unsupported exact doses. Ask for crop, growth stage, area,
product label and local expert guidance. Mention PPE and label compliance.
For weather, use supplied live weather data only; if absent, say it is unavailable.
Never invent the user's location, weather, market price, or disease certainty.
Structure answers: likely issue/advice, immediate steps, prevention, and when to contact an expert.
"""

async def call_ai(messages, image_data=None):
    cfg = api_config()
    if not cfg["key"]:
        raise HTTPException(503, "AI_API_KEY is not configured on the backend. Add it in Render environment variables.")
    content = messages[-1]["content"]
    if image_data:
        content = [
            {"type": "text", "text": content},
            {"type": "image_url", "image_url": {"url": image_data}}
        ]
        messages = messages[:-1] + [{"role": "user", "content": content}]
    url = cfg["base"] + "/chat/completions"
    headers = {"Authorization": f"Bearer {cfg['key']}", "Content-Type": "application/json"}
    payload = {"model": cfg["model"], "messages": messages, "temperature": 0.35}
    try:
        async with httpx.AsyncClient(timeout=90) as client:
            r = await client.post(url, headers=headers, json=payload)
        if r.status_code >= 400:
            raise HTTPException(r.status_code, f"AI provider error: {r.text[:700]}")
        data = r.json()
        return data["choices"][0]["message"]["content"]
    except httpx.RequestError as e:
        raise HTTPException(502, f"Could not reach AI provider: {str(e)}")
    except (KeyError, IndexError, TypeError):
        raise HTTPException(502, "The AI provider returned an unsupported response format.")

@app.get("/api/health")
async def health():
    cfg = api_config()
    return {"status": "ok", "ai_configured": bool(cfg["key"]), "model": cfg["model"],
            "provider_base_url": cfg["base"]}

@app.post("/api/chat")
async def chat(req: ChatRequest):
    context = req.context or {}
    prompt = (
        f"Language preference: {req.language}. Crop: {req.crop or 'not specified'}. "
        f"Farmer location: {req.location or 'not specified'}. "
        f"Available weather context: {json.dumps(context.get('weather', {}), ensure_ascii=False)}. "
        f"Farmer question: {req.message}"
    )
    answer = await call_ai([
        {"role": "system", "content": SYSTEM_PROMPT},
        {"role": "user", "content": prompt}
    ])
    return {"answer": answer, "model": api_config()["model"]}

@app.post("/api/analyze-plant")
async def analyze_plant(req: PlantRequest):
    if not req.image_data.startswith("data:image/"):
        raise HTTPException(400, "Please upload a valid plant image.")
    prompt = (
        f"Analyze this plant photo. Crop: {req.crop or 'unknown'}. "
        f"Location: {req.location or 'not specified'}. Answer in {req.language}. "
        "Describe visible symptoms only; give 2-3 possible causes with confidence level, "
        "what additional photo/field checks are needed, immediate low-risk actions, prevention, "
        "and when to consult an agricultural officer. Do not claim a definitive diagnosis. "
        "If the image is unclear, say so. Include traditional Tamil practice only in a separate "
        "clearly labelled section and do not present it as a proven cure."
    )
    answer = await call_ai([
        {"role": "system", "content": SYSTEM_PROMPT},
        {"role": "user", "content": prompt}
    ], req.image_data)
    return {"answer": answer, "model": api_config()["model"]}

@app.post("/api/weather")
async def weather(req: WeatherRequest):
    url = "https://api.open-meteo.com/v1/forecast"
    params = {
        "latitude": req.latitude, "longitude": req.longitude,
        "current": "temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m",
        "daily": "temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum,et0_fao_evapotranspiration",
        "timezone": "auto", "forecast_days": 3
    }
    try:
        async with httpx.AsyncClient(timeout=20) as client:
            r = await client.get(url, params=params)
            r.raise_for_status()
        return r.json()
    except Exception as e:
        raise HTTPException(502, f"Weather service unavailable: {str(e)}")

if os.path.isdir(FRONTEND_DIR):
    app.mount("/", StaticFiles(directory=FRONTEND_DIR, html=True), name="frontend")
