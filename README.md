# Train Frontend (Fused) — hand-off copy

Next.js 16 + Tailwind frontend for the train split-ticket search app. The UI talks to a
Python backend (`Train_Project`) through server-side route handlers only; no API key ever
reaches the browser.

## What is in this folder

- `src/` — the app (UI, search panel, agent trace, quota panel, API route handlers)
- `src/lib/api/train-backend.ts` — the single server-side bridge to the Python backend
- `src/app/api/search/route.ts`, `src/app/api/search/stream/route.ts` — search snapshot + SSE proxy
- `src/app/api/stations/route.ts` — serves the full station catalogue (8,961 station codes)
- `src/features/search/use-station-catalog.ts` — client hook that loads that catalogue

`node_modules/`, `.next/`, build caches and the real `.env` are **not** included.

## Prerequisites

1. Node.js 20+ (or Bun) and npm.
2. The Python backend running locally — the `Train_Project` folder (separate project).
   It reads the IRCTC / RailRadar API keys from **its own** `.env`; copy those keys into your
   own backend `.env`, they are intentionally not shipped here.

## Setup

```bash
npm install          # or: bun install
cp .env.example .env # then edit the values
npm run dev          # http://127.0.0.1:3000
```

Start the backend in a second terminal:

```bash
cd ../Train_Project
.venv/bin/python -m train_project.api   # serves http://127.0.0.1:8000
```

If your backend lives somewhere else, either set `TRAIN_BACKEND_URL` in `.env` or edit the
`backend` script in `package.json` (it currently assumes the folder sits next to this one).

Check it is alive: `curl 127.0.0.1:8000/api/health`

## Environment variables

| Name | Required | Purpose |
| --- | --- | --- |
| `TRAIN_BACKEND_URL` | recommended | Backend base URL, default `http://127.0.0.1:8000` |
| `DATABASE_URL` | optional | Only used by the Prisma schema / `src/lib/db.ts`, which nothing imports at runtime |

API keys (IRCTC / RailRadar) belong in the **backend's** `.env`, never here.

## Behaviour without the backend

- Station search still works: the buffer falls back to the built-in curated list and the
  full catalogue is re-fetched from `/api/stations` whenever the backend is reachable.
- Actual train searches return a clean `502 UPSTREAM_ERROR` instead of fake data.
- Live availability may be capped by the backend's monthly API quota; when exhausted the
  backend returns `TOO_MANY_REQUESTS` and results show no coverage for that pair.

## Useful scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server on port 3000 (writes `dev.log`) |
| `npm run build` | Production build |
| `npm start` | Run the standalone build |
| `npm run lint` | ESLint |
| `npm run backend` | Start the Python backend (expects `../Train_Project`) |
