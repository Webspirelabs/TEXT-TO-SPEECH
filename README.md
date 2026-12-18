# Voxify Text-to-Speech

A full-stack React and Express text-to-speech application.

## Run locally

```powershell
npm.cmd install
npm.cmd run install:all
npm.cmd run dev
```

- Frontend: http://localhost:5173
- Backend: http://localhost:5000

Speech is generated through keyless Google Translate endpoints, so no API keys or `.env` setup are required. Input text is sent to Google for language detection and speech synthesis. The server separates script changes (including Tamil and English) and detects language by sentence/clause before synthesis. These public endpoints require an internet connection and may be rate-limited or changed by the provider. The output is limited to 10,000 characters, and the generated MP3 can be played or downloaded.

## API

- `GET /api/health`
- `GET /api/voices`
- `POST /api/tts`
