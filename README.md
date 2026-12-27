# Twiggy Genie

> **Your Food. Your Preferences. Your Genie.**

AI-assisted food ordering platform built with **FastAPI**, **SQLAlchemy**, **React + TypeScript + Tailwind CSS** (Fresh Premium + Modern Food-Tech theme: warm cream `#FFF9F0`, forest green `#174C3C`, teal `#168C88`, vibrant orange `#F28C38`), and a **Streamable HTTP MCP server** exposing 8 authenticated ordering tools at `/mcp`.

## Project Structure

- `backend/` — FastAPI REST API (`main.py`), SQLAlchemy ORM (`app/models/models.py`), non-destructive migrations (`app/database/session.py`), RBAC (`customer` / `restaurant_staff` / `admin`), two-sided delivery OTP confirmation & disputes, Tamil/Tanglish/English query parser, location-based discovery vs. checkout validation, AI Genie chat (SSE streaming + rule-based demo mode), schema-adaptive dataset importer (`import_dataset.py`), and starter role seeder (`seed_roles.py`).
- `frontend/` — React 18 + TypeScript + Vite + Tailwind CSS web application with role-selection login, customer dashboard, dish-first restaurant discovery with voice search, cart/checkout, order tracking with OTP display & disputes, restaurant staff portal, and admin console.
- `mcp-server/` — Official Python MCP SDK Streamable HTTP server (`server.py`) exposing 8 JWT-authenticated ordering tools at `/mcp`.
- `dataset/` — Source dataset files (`restaurants.json`, `restaurants.csv`, `dishes.json`, `dishes.csv`, `intents.json`). Preserved intact — never fabricated or overwritten.
- `evaluation/` — Evaluation runner (`run_evaluation.py`) and latest evaluation outputs (`latest_report.json`, `evaluation_report.json`).
- `docs/` — Supplementary guides (`API.md`, `ARCHITECTURE.md`, `DATABASE.md`, `DEPLOYMENT.md`, `EVALUATION_REPORT.md`, `MCP_GUIDE.md`).

For detailed system diagrams, ER schema, full REST route matrix, MCP architecture, and design trade-offs, see [ARCHITECTURE.md](ARCHITECTURE.md).

---

## A. Setup Instructions

### Prerequisites
- **Python** 3.11+ (verified locally on Python `3.13.14`)
- **Node.js** 18+ and **npm** (verified locally on Node `v24.19.0`, npm `11.17.0`)
- Optional: **PostgreSQL** for production (SQLite is the local default at `./twiggy_genie.db`)

### 1. Environment Configuration (`.env.example`)
Copy `.env.example` to `.env` at the project root and replace placeholder values before deploying:

```bash
# macOS / Linux
cp .env.example .env

# Windows PowerShell
Copy-Item .env.example .env
```

Generate a strong random JWT signing secret:
```bash
python -c "import secrets; print(secrets.token_urlsafe(48))"
```

| Variable | Required? | Default / Example | Purpose |
| :--- | :---: | :--- | :--- |
| `JWT_SECRET_KEY` | **Required (prod)** | `CHANGE_ME_...` | HS256 secret used by both FastAPI and MCP server to sign/verify access tokens. |
| `DATABASE_URL` | Optional | `sqlite:///./twiggy_genie.db` | SQLAlchemy DB URL; switch to `postgresql+psycopg2://...` for PostgreSQL. |
| `JWT_ALGORITHM` | Optional | `HS256` | JWT signing algorithm (must match between backend and MCP server). |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | Optional | `1440` | Access token lifetime in minutes. |
| `DATASET_DIR` | Optional | `./dataset` | Directory scanned by `import_dataset.py` and startup auto-import. |
| `AUTO_IMPORT_DATASET` | Optional | `true` | Automatically import unimported files from `DATASET_DIR` on backend startup. |
| `DEFAULT_DELIVERY_FEE` | Optional | `35.0` | Fallback delivery fee (INR) when not specified on a restaurant. |
| `FREE_DELIVERY_MIN_ORDER` | Optional | `499.0` | Order subtotal threshold for free delivery. |
| `TAX_RATE_PERCENT` | Optional | `5.0` | GST tax percentage applied to checkout totals. |
| `CONFIRMATION_TTL_SECONDS` | Optional | `300` | Expiry window for single-use `preview_order` confirmation IDs. |
| `LOYALTY_POINTS_PER_100_INR` | Optional | `10` | Points awarded per ₹100 on delivered orders. |
| `MILESTONE_ORDER_COUNT` | Optional | `5` | Completed orders required to unlock a milestone coupon. |
| `MILESTONE_COUPON_DISCOUNT` | Optional | `100.0` | Flat INR value of milestone reward coupons. |
| `AI_PROVIDER` | Optional | `demo` | `demo`, `openai`, or `gemini` (see [AI Usage Log](#d-ai-usage-log)). |
| `OPENAI_API_KEY` | Optional | *(empty)* | Enables live OpenAI-compatible tool-calling when `AI_PROVIDER=openai`. |
| `OPENAI_MODEL` | Optional | `gpt-4o-mini` | Model name for OpenAI-compatible endpoint. |
| `OPENAI_BASE_URL` | Optional | `https://api.openai.com/v1` | Base URL for OpenAI-compatible API. |
| `GEMINI_API_KEY` | Optional | *(empty)* | Reserved setting in config; not wired to a live caller in `ai_agent.py` yet. |
| `GEMINI_MODEL` | Optional | `gemini-2.0-flash` | Model name reserved for future Gemini integration. |
| `BACKEND_HOST` / `BACKEND_PORT` | Optional | `0.0.0.0` / `8000` | FastAPI listen address/port reference. |
| `BACKEND_API_URL` | Optional | `http://localhost:8000` | Backend URL called by the MCP server. |
| `CORS_ORIGINS` | Optional | `http://localhost:5173,...` | Comma-separated allowed browser origins. |
| `MCP_HOST` / `MCP_PORT` / `MCP_PATH` | Optional | `0.0.0.0` / `8001` / `/mcp` | MCP Streamable HTTP bind host, port, and route prefix. |
| `MCP_PUBLIC_URL` | Optional | `http://localhost:8001/mcp` | Public MCP URL surfaced in `/health`. |
| `MCP_AUTH_DISABLED` | Optional | `false` | Listed in `.env.example`; `server.py` enforces Bearer JWT unconditionally on `/mcp`. |
| `VITE_API_BASE_URL` | Optional | `http://localhost:8000` | Frontend API base URL override (defaults to relative `/api` via Vite proxy). |
| `VITE_MCP_ENDPOINT` | Optional | `http://localhost:8001/mcp` | MCP endpoint reference for frontend tooling. |

> Never commit `.env`, database files, tokens, or real API keys. Keep `.env.example` placeholder-only.

### 2. Backend Installation & Startup
```bash
cd backend
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```
- Swagger UI: `http://localhost:8000/docs`
- Health check: `http://localhost:8000/health`

### 3. Dataset Import & Starter Role Seeding
Dataset import runs automatically when `AUTO_IMPORT_DATASET=true`. To run it manually or seed starter role accounts:
```bash
cd backend
python import_dataset.py
python seed_roles.py
```
- Original restaurant IDs (120 restaurants across 6 cities) and dish IDs (3,000 rows preserved; `882` exact duplicates flagged non-destructively via `is_hidden_duplicate=true`, leaving `2,118` unique visible dishes) are preserved.
- Missing allergen declarations are persisted as `NULL` (`allergens_declared=false`) and surfaced as **`unknown` (never assumed safe)**.
- Existing `raw_metadata` `lat`/`lng` values are promoted to `restaurants.latitude` / `restaurants.longitude` without fabricating coordinates, delivery radii, or serviceable areas.

### 4. MCP Server Installation & Startup
```bash
cd mcp-server
pip install -r requirements.txt
python server.py
```
- Streamable HTTP endpoint: `http://localhost:8001/mcp` (requires `Authorization: Bearer <JWT>`)
- Health check: `http://localhost:8001/health`

### 5. Frontend Installation & Startup
```bash
cd frontend
npm install
npm run dev
```
- App URL: `http://localhost:5173`
- On Windows PowerShell, use `npm.cmd run build` if script execution policy blocks `npm`.

---

## B. Test Login Credentials

The accounts below were verified against `backend/seed_roles.py` and the live local SQLite schema. **Passwords are intentionally not printed in documentation** — inspect `backend/seed_roles.py` locally (or rotate them via Admin/DB before any shared deployment).

| Role | Login Email | Assigned Restaurant | Permissions & Access | Setup / Password Source |
| :--- | :--- | :--- | :--- | :--- |
| **Admin (`admin`)** | `admin@twiggygenie.com` | Platform-wide (`None`) | Full access to `/api/admin/*`: manage users & roles, restaurants, delivery radii/serviceable areas, dishes, all orders, delivery disputes, audit logs, and dataset imports. | Created idempotently by `backend/seed_roles.py`. See script locally for starter password. |
| **Restaurant Staff (`restaurant_staff`)** | `staff.r001@twiggygenie.com` | `R001` (first restaurant in DB) | Scoped strictly to `/api/staff/*` for `R001`: accept/reject/update order status up to `OUT_FOR_DELIVERY` / `AWAITING_CONFIRMATION`, verify customer Delivery OTP, manage `R001` menu & open status, configure `R001` delivery coverage. Login requires matching Restaurant ID `R001`. | Created idempotently by `backend/seed_roles.py`. See script locally for starter password. |
| **Customer (`customer`)** | *Self-registered* | None | Browse restaurants/menus, AI Genie chat & voice search, manage cart, place orders (two-step preview/confirm + delivery check), view Delivery OTP, confirm receipt or open disputes, cancel before `OUT_FOR_DELIVERY`, review delivered orders, earn rewards, edit profile & location. Cannot update order status or access staff/admin APIs. | Register via UI (`/login` → **Customer** → **Register**) or `POST /api/auth/register`. No hardcoded customer password exists in `seed_roles.py`. |

Security guarantees enforced by `backend/app/api/auth.py`:
- Self-registration **always** assigns `role="customer"`, ignoring any supplied role fields.
- Login validates `expected_role` against the authenticated database role (`403` on mismatch) and checks `restaurant_id` ownership for staff accounts (`400`/`403` on mismatch).

---

## C. Feature Status

| Feature | Implementation Status | Testing Status | Notes |
| :--- | :--- | :--- | :--- |
| Customer authentication & role-selection login | Implemented | Tested (pytest) | JWT auth, bcrypt hashing, backend role verification (`expected_role`, `restaurant_id`), no self-escalation. |
| Restaurant discovery & dish-first search | Implemented | Tested (pytest + live DB query) | Reads 6 cities dynamically from `dataset/intents.json`; shows verified deliverable + same-city `unverified` restaurants (hiding other-city unverified). **Limitation:** all 120 live dataset restaurants have `delivery_radius_km=NULL` and `serviceable_areas=NULL` until configured by admin/staff. |
| English / Tamil / Tanglish voice search | Partially verified (parser tested; browser mic unverified) | Backend parser & chat tested (pytest); live browser microphone not interactively tested | Defaults Web Speech API to `ta-IN` with fallback to `en-IN` and normalizes Tamil Unicode + Tanglish + English quantities/budgets/intent on the backend. Depends on browser speech support. |
| Cart, customizations & two-step checkout | Implemented | Tested (pytest) | Validates allergens, diet, customization pricing, single-use cart-hash-bound `confirmation_id`, idempotency key, and re-validates delivery coverage before checkout (`400` if unverified/out-of-range). |
| Order tracking & two-sided Delivery OTP | Implemented | Tested (pytest) | Unique 6-digit OTP visible only to order owner; direct `DELIVERED` API bypass blocked (`403`); 5-attempt lockout (`429`); replay rejected (`409`); `AWAITING_CONFIRMATION` + customer confirmation + `NOT_RECEIVED` / `RECEIVED_WITH_ISSUE` disputes. |
| Restaurant staff dashboard | Implemented | Backend APIs tested (pytest); UI production build passed | Scoped strictly to `assigned_restaurant_id`; OTP verification panel, status controls, menu CRUD, open/closed toggle, delivery coverage config. Interactive browser click-through not run in latest turn. |
| Admin dashboard | Implemented | Backend APIs tested (pytest); UI production build passed | User/role creation, restaurant & delivery coverage management, order & audit log viewer, dispute review/resolution, dataset import trigger & logs. Interactive browser click-through not run in latest turn. |
| Reviews and ratings | Implemented | Tested (pytest) | Allowed only on `DELIVERED` orders; duplicate prevented (`409`), edit supported (`PUT /api/reviews/order/{order_id}`); recalculates restaurant/dish ratings. |
| Rewards and loyalty | Implemented | Tested (pytest) | Default coupons (`FIRSTGENIE`, `GENIE50`, `FEAST15`), points earned idempotently on `DELIVERED`, milestone coupon generation every `MILESTONE_ORDER_COUNT` orders. |
| Dietary and allergen safety | Implemented | Tested (pytest + eval) | Enforces `veg` / `jain` / `eggetarian` / `non_veg` and allergen exclusions; missing allergens stored as `NULL` (`unknown != safe`); non-medical health sensitivity reminders require `health_consent=true`. |
| MCP integration (`/mcp`) | Implemented | **Live MCP client verified** (official Python SDK Streamable HTTP) | Streamable HTTP server (`mcp 2.4.1`) with Bearer JWT auth middleware (`401` when unauthenticated), `ContextVar` token forwarding, 8 typed tools (`CustomizationInput` schema on `add_to_cart`), tested live against `:18000` / `:18001/mcp`. Note: Starlette `Mount("/mcp")` redirects `POST /mcp` → `/mcp/` (`307`). |
| AI assistant (`/api/chat/*`) | **Demo Mode** (deterministic rule-based agent) | Tested (pytest + eval) | No `.env` or LLM API key configured; runs `_run_rule_agent` sharing the same 8 tool names & backend logic **in-process** (not HTTP loopback to `:8001/mcp`). OpenAI-compatible tool calling activates when `AI_PROVIDER=openai` and `OPENAI_API_KEY` are set. |
| Dataset evaluation | Implemented | **39/40 (97.5%) verified** | `evaluation/latest_report.json` against `dataset/intents.json` (120 restaurants, 3,000 dishes): **0** diet/allergen/budget/closed-restaurant/injection violations; avg `0.9` tool calls; avg `324.59 ms` latency (p95 `516.55 ms`); `$0.00` cost (demo mode). Intent `#5` (`Pune`, `"order 10 paneer biryanis for the office"`) failed strictly because `0` biryani dishes exist in Pune in the preserved dataset. |
| Evaluation token (`POST /api/eval/token`) | Implemented | **Tested (pytest + live MCP)** | Creates a fresh isolated `customer` user (`veg` / `jain` / `eggetarian` / `non_veg` + aliases `egg` / `nonveg`), returns `{ "token": "..." }` valid on both FastAPI and `/mcp`. |

---

## D. AI Usage Log

This project is transparent about where AI is and is **not** actively running:

- **Current Runtime Mode:** **`demo` (No external LLM API configured).** No `.env` file exists in the repository root, so `OPENAI_API_KEY` and `GEMINI_API_KEY` are empty and `Settings.resolved_ai_provider` resolves to `"demo"`.
- **What Runs in Demo Mode (`backend/app/services/ai_agent.py` → `_run_rule_agent`):**
  - A deterministic rule-based orchestrator paired with `backend/app/services/query_parser.py` (English, Tanglish, and Tamil Unicode script normalization, budget/quantity/intent/spice/diet/allergen extraction).
  - Executes real database queries and real backend functions mirroring the 8 MCP tools (`search_restaurants`, `get_menu`, `add_to_cart`, `view_cart`, `preview_order`, `place_order`, `track_order`, `cancel_order`).
  - Applies prompt-injection scanning/sanitization (`app/core/security_guard.py`) to untrusted restaurant descriptions and reviews.
  - Never fabricates restaurants, dishes, prices, ratings, or delivery ETAs.
- **External LLM Support (Optional / Not Currently Active):**
  - `OPENAI_API_KEY` + `AI_PROVIDER=openai` activates `_run_openai_agent`, which sends OpenAI-compatible `/chat/completions` function-calling requests (default model config: `gpt-4o-mini`).
  - On any external LLM exception, `process_chat_message()` falls back automatically to `_run_rule_agent` (`ai_mode="demo_fallback"`).
  - `GEMINI_API_KEY` / `GEMINI_MODEL` (`gemini-2.0-flash`) are defined in `app/core/config.py`, **but no Gemini HTTP caller is currently implemented in `ai_agent.py`** — setting only `GEMINI_API_KEY` will still execute the rule-based fallback.
- **Voice Recognition:** Uses the browser's built-in **Web Speech API** (`SpeechRecognition` / `webkitSpeechRecognition`) defaulting to `ta-IN` (`Auto` mode) with fallback to `en-IN`. Recognition quality and offline availability depend on the client browser/OS.
- **Current Limitations:**
  - Demo mode handles structured food ordering, Tamil/Tanglish/English dish search, cart, preview/confirm, track/cancel, and budget planning deterministically, but does not perform open-ended generative conversation.
  - Prompt-injection checks use pattern matching/sanitization rather than an external moderation model.

---

## Genie & MCP Tool Integration

Twiggy Genie defines the same eight tool names across both the built-in Genie assistant and the standalone MCP server:

- `search_restaurants`
- `get_menu`
- `add_to_cart`
- `view_cart`
- `preview_order`
- `place_order`
- `track_order`
- `cancel_order`

Both execution paths reuse the same tool names and shared backend business logic (dietary checks, allergen safety, location rules, confirmation validation, and order lifecycle), but communicate differently:

| Execution Path | Transport & Auth | How Tools Execute |
| :--- | :--- | :--- |
| **Genie web chat (`/api/chat/*`)** | REST / SSE + Bearer JWT (frontend → FastAPI) | Executes tools **in-process** through `_execute_tool()` in `backend/app/services/ai_agent.py`, calling the shared backend service layer directly. |
| **External MCP clients (`/mcp`)** | Streamable HTTP + Bearer JWT (`Authorization: Bearer <JWT>`) | Handled by the standalone MCP server (`mcp-server/server.py`), which validates the Bearer JWT, binds it via `ContextVar`, and invokes the corresponding FastAPI endpoints over HTTP via the MCP protocol. |

> **Important:** Genie does **not** currently make an HTTP loopback call to the `/mcp` endpoint, and does **not** connect to or invoke the standalone remote MCP server directly. The MCP server separately exposes the same eight tools over Streamable HTTP at `/mcp` for external MCP clients (such as MCP Inspector or compatible agent hosts).

---

## Connecting with MCP Inspector / Real MCP Client

1. Start the backend (`uvicorn main:app --port 8000`) and MCP server (`python server.py` on port `8001`).
2. Mint an isolated test JWT via `POST /api/eval/token`:
```bash
curl -X POST http://localhost:8000/api/eval/token \
  -H "Content-Type: application/json" \
  -d '{"diet": "veg", "allergens": ["peanut"], "city": "Chennai", "budget": 500}'
```
3. Connect your MCP client (e.g., MCP Inspector) using:
   - **Transport:** `Streamable HTTP`
   - **URL:** `http://localhost:8001/mcp/` (trailing slash avoids Starlette's `307` redirect from `/mcp`)
   - **Header:** `Authorization: Bearer <token from step 2>`
4. All 8 tools are available: `search_restaurants`, `get_menu`, `add_to_cart`, `view_cart`, `preview_order`, `place_order`, `track_order`, `cancel_order`.

---

## Tests & Evaluation

```bash
# Backend pytest suite (11 tests covering auth, RBAC, safety, OTP/disputes, Tamil/Tanglish, 6-city location discovery, eval token & guardrails)
cd backend
python -m pytest tests/test_twiggy_genie.py -v

# Frontend type-check & production build
cd frontend
npm run build
# (On Windows PowerShell: npm.cmd run build)

# Intent evaluation against dataset/intents.json
python evaluation/run_evaluation.py
```

Latest verified results:
- Backend pytest (`python -m pytest tests/test_twiggy_genie.py -v`): **11 passed in 51.21s**.
- Frontend production build (`npm.cmd run build`): **Succeeded** (`tsc -b && vite build`, `17.74s`).
- Live MCP client test (official Python MCP SDK `streamable_http_client` + `ClientSession` on isolated ports `:18000` / `:18001/mcp`): **Passed** (`401` unauthenticated, eval token minted, 8 tools listed with typed `CustomizationInput` schema, `search_restaurants(Chennai)` → `20`, `get_menu(R024)` → `14`, `view_cart`, `track_order`, invalid `confirmation_id` rejected).
- Dataset evaluation (`evaluation/latest_report.json`): **39/40 passed (97.5%)**, `0` diet/allergen/budget/closed-restaurant/injection violations, avg `0.9` tool calls, avg `324.59 ms` latency (`min 53.03 ms`, `p95 516.55 ms`, `max 725.43 ms`), `$0.00` estimated cost (demo mode). Single failure: `#5` (`Pune`, `"order 10 paneer biryanis for the office"`) because `0` biryani dishes exist in Pune in the preserved dataset.
