# TemoBay AI Customer Support Backend

Self-hosted customer support AI. **No external API.** Runs entirely on this machine.

## Stack
- Node.js (no dependencies — uses built-in `http`)
- TF-IDF retrieval over a curated Bangla/English knowledge base (`data/faq.json`)
- "Training" = building the TF-IDF index (`npm run train` → `model/model.json`)

## Run
```bash
cd backend
npm run train   # build model/model.json
npm start       # http://127.0.0.1:4000
```

Endpoints:
- `GET /health` → `{ ok: true }`
- `POST /chat`  → `{ messages, settings? }` → `{ reply, intent, score }`

## Integration with Next.js
Set in the project `.env`:
```
AI_BACKEND_URL=http://127.0.0.1:4000
```
The Next.js route `/api/support/chat` proxies to this backend and falls back gracefully if it is down.

## Retraining
Edit `data/faq.json` (add Q&A pairs), then `npm run train`. Restart the server.