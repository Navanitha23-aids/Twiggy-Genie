# Twiggy Genie — Deployment Guide

## Environment Variables Required in Production

Set these via your host's secret manager (never commit real secrets):

- `DATABASE_URL` — PostgreSQL connection string (`postgresql+psycopg2://user:pass@host:5432/twiggy_genie`)
- `JWT_SECRET_KEY` — Strong random secret (`python -c "import secrets; print(secrets.token_urlsafe(48))"`)
- `CORS_ORIGINS` — Comma-separated allowed frontend origins (e.g., `https://app.twiggygenie.com`)
- `BACKEND_API_URL` — Internal/public backend URL used by the MCP server
- `MCP_PUBLIC_URL` — Public MCP endpoint URL (e.g., `https://mcp.twiggygenie.com/mcp`)
- `AI_PROVIDER` — `openai`, `gemini`, or `demo`
- `OPENAI_API_KEY` / `OPENAI_MODEL` (optional for live LLM tool calling)
- `VITE_API_BASE_URL` — Frontend build-time backend URL
- `VITE_MCP_ENDPOINT` — Frontend build-time MCP URL

## Deploying Each Service

### 1. Backend (FastAPI)
```bash
cd backend
pip install -r requirements.txt
uvicorn main:app --host 0.0.0.0 --port 8000 --workers 2
```
Health probe: `GET /health`

### 2. MCP Server (Streamable HTTP)
```bash
cd mcp-server
pip install -r requirements.txt
python server.py
```
Ensure `JWT_SECRET_KEY` matches the backend exactly so Bearer token verification succeeds.
Health probe: `GET /health`

### 3. Frontend (React + Vite)
```bash
cd frontend
npm ci
npm run build
# Deploy frontend/dist/ to Vercel, Netlify, Cloudflare Pages, or Nginx
```
Configure SPA fallback rewrite (`/* -> /index.html`).
