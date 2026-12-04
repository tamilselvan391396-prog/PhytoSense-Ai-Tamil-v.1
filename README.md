
# PhytoSense Tamil Farmer AI

A mobile-first bilingual (Tamil + English) agriculture assistant based on the PhytoSense field-lab concept.

## Features
- Tamil / English / auto language selection
- Plant photo analysis using a vision-capable AI model
- Crop and farming Q&A
- Traditional Tamil plant-practice information, clearly separated from proven treatment
- Location via phone GPS or manual village/district search
- 3-day weather forecast through Open-Meteo (no weather API key required)
- Local watering reminders stored on the device
- PWA install support
- Configurable OpenAI-compatible AI provider

## “Any API” configuration
This starter supports providers that implement the OpenAI-compatible `/chat/completions` API, including OpenAI-compatible gateways and local servers. Configure these environment variables on Render:

- `AI_API_KEY`: secret key (backend only)
- `AI_BASE_URL`: provider base URL, e.g. `https://api.openai.com/v1`
- `AI_MODEL`: exact model ID supported by that provider

For example, to use an NVIDIA NIM model, set its official OpenAI-compatible base URL, NVIDIA API key, and exact model ID from your NVIDIA account. Do not put API keys in frontend files or GitHub Pages.

Some providers use different request/response formats. Those require a small provider adapter in `backend/main.py`; they cannot be made interchangeable by changing only the key.

## Deploy to Render
1. Create a GitHub repository and upload the complete contents of this ZIP.
2. In Render, choose **New + → Blueprint** and connect the repository. Render reads `render.yaml`.
3. In the Render service Environment page, set `AI_API_KEY`.
4. Set `AI_BASE_URL` and `AI_MODEL` for your chosen provider.
5. Deploy. Open the generated `onrender.com` URL.
6. Test `/api/health`; it should show `ai_configured: true`.

## Run locally
```bash
cd project-folder
python -m venv .venv
# Windows: .venv\Scripts\activate
# Android/Termux/Linux/macOS: source .venv/bin/activate
pip install -r backend/requirements.txt
export AI_API_KEY="your-key"
export AI_BASE_URL="https://api.openai.com/v1"
export AI_MODEL="gpt-4o-mini"
uvicorn backend.main:app --reload
```
Open `http://127.0.0.1:8000`.

## Important limitations / safety
- Plant photo analysis requires a vision-capable model at the configured provider.
- Weather uses Open-Meteo and needs internet access.
- GPS requires user permission. Manual place search is also available.
- Water reminders are browser/device-local. They are most reliable while the app is open; mobile operating systems may suspend browser timers in the background. A true closed-app scheduled reminder needs native Android notification scheduling or a push-notification backend.
- Traditional remedies are cultural/agricultural reference information, not guaranteed cures. Test any low-risk practice on a small area and consult TNAU/KVK/Agriculture Department for serious crop problems.
- AI outputs can be incorrect. Follow registered product labels and local agricultural expert guidance for pesticides and fertilizers.
- No live mandi prices or government scheme database is wired in this starter; add official data sources before relying on those features.
