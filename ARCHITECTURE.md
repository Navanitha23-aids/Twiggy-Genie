# Twiggy Genie — System Architecture

This document describes the **actual implemented architecture** of Twiggy Genie as verified against the source code (`backend/`, `frontend/`, `mcp-server/`, `dataset/`).

---

## A. System Architecture Diagram

```mermaid
flowchart TB
    CUST["Customer / Staff / Admin\n(Browser + Optional Web Speech API ta-IN / en-IN)"]
    EXT_MCP["External MCP Client\n(Bearer JWT)"]

    subgraph FE["Frontend (:5173) — React 18 + TypeScript + Vite + Tailwind"]
        UI_AUTH["Role-Selection Auth\n(Customer / Staff / Admin)"]
        UI_DISC["Discovery, Voice Search & Menu\n(RestaurantsPage / DashboardPage)"]
        UI_GENIE["AI Genie Chat UI\n(SSE Stream + Voice Hook)"]
        UI_ORD["Cart, Checkout, OTP Tracking\n& Dispute Reporting"]
        UI_PORTALS["Staff Dashboard & Admin Console"]
    end

    subgraph BE["Backend (:8000) — FastAPI + SQLAlchemy"]
        AUTH["Auth & RBAC Layer\n(PyJWT HS256 + bcrypt)"]
        DISC["Food Intelligence, Location Service\n& Tamil/Tanglish Query Parser"]
        COMM["Order State Machine, Delivery OTP,\nDisputes, Reviews & Loyalty"]
        GUARD["Security Guardrails\n(Allergen, Diet, Prompt-Injection)"]
        AGENT["AI Genie Agent\n(Demo Rule Agent / Optional OpenAI Tool Calling)"]
        IMP["Schema-Adaptive Dataset Importer\n(import_dataset.py)"]
    end

    subgraph MCP["MCP Server (:8001/mcp) — Streamable HTTP"]
        MCP_MW["BearerAuthASGIMiddleware\n(ContextVar Token Forwarding)"]
        MCP_TOOLS["8 Registered MCP Tools\n(tools/order_tools.py)"]
    end

    DB[("SQLite (local default)\nPostgreSQL-ready via DATABASE_URL")]
    DS["dataset/\n(restaurants, dishes, intents.json)"]
    LLM["External OpenAI-Compatible API\n(Optional — currently UNCONFIGURED)"]

    CUST -->|"HTTP / HTTPS"| FE
    UI_AUTH -->|"REST JSON"| AUTH
    UI_DISC -->|"REST + JWT"| DISC
    UI_ORD -->|"REST + JWT"| COMM
    UI_PORTALS -->|"REST + Role JWT"| COMM
    UI_GENIE -->|"SSE POST /api/chat/stream + JWT"| AGENT

    EXT_MCP -->|"Streamable HTTP + Bearer JWT"| MCP_MW
    MCP_MW --> MCP_TOOLS
    MCP_TOOLS -->|"Forwarded Bearer JWT (httpx)"| BE

    AUTH --> DB
    DISC --> GUARD
    DISC --> DB
    COMM --> GUARD
    COMM --> DB
    AGENT --> DISC
    AGENT --> COMM
    AGENT --> GUARD
    AGENT -.->|"Only if AI_PROVIDER=openai & OPENAI_API_KEY set"| LLM
    DS -->|"import_dataset.py / startup auto-import"| IMP --> DB
```

### Communication & Isolation Paths
- **Frontend → Backend:** Axios client (`frontend/src/api/client.ts`) sends `Authorization: Bearer <JWT>` from `localStorage`; AI chat uses `fetch` streaming Server-Sent Events from `POST /api/chat/stream`.
- **MCP Server → Backend:** `BearerAuthASGIMiddleware` in `mcp-server/server.py` validates HS256 JWTs on `/mcp`, stores the caller's token in an async `ContextVar` (`current_bearer_token`), and forwards it via `httpx` to `BACKEND_API_URL`.
- **No direct DB access from Frontend or MCP:** Both layers rely solely on the FastAPI backend as the single source of truth.
- **External LLM:** **Not currently configured** (no `.env` file present). When `AI_PROVIDER=openai` and `OPENAI_API_KEY` are set, `backend/app/services/ai_agent.py` calls `{OPENAI_BASE_URL}/chat/completions`; otherwise `_run_rule_agent` executes locally against real DB queries.

---

## B. Technology Stack

| Layer | Technology | Declared Version (`requirements.txt` / `package.json`) | Verified Local Runtime |
| :--- | :--- | :--- | :--- |
| **Backend Runtime** | Python | — | `3.13.14` |
| **Backend Framework** | FastAPI | `==0.115.6` | `0.141.1` |
| **ASGI Server** | Uvicorn (`standard`) | `==0.34.0` | `0.52.1` |
| **ORM / Database** | SQLAlchemy | `==2.0.36` | `2.0.51` |
| **DB Drivers** | SQLite (stdlib) / `psycopg2-binary` | `==2.9.10` (PostgreSQL driver) | SQLite local (`twiggy_genie.db`) |
| **Validation / Settings** | Pydantic / `pydantic-settings` / `email-validator` | `==2.10.4` / `==2.7.0` / `==2.2.0` | Pydantic `2.13.4` |
| **Auth / Crypto** | PyJWT / bcrypt / stdlib `hashlib`+`hmac`+`secrets` | `PyJWT==2.10.1`, `bcrypt==4.2.1` | `PyJWT 2.10.1`, `bcrypt 4.2.1` |
| **HTTP Client** | HTTPX | `==0.28.1` | `0.28.1` |
| **Testing** | pytest / pytest-asyncio | `==8.3.4` / `==0.25.0` | `pytest 8.2.2` |
| **MCP Server** | Official Python MCP SDK (`MCPServer` v2 / `FastMCP` v1 compatible) + Starlette | `mcp>=1.6.0`, `starlette>=0.41.0` | `mcp 2.4.1`, `starlette 1.5.0` |
| **Frontend Runtime** | Node.js / npm | — | Node `v24.19.0`, npm `11.17.0` |
| **Frontend Framework** | React + React Router DOM | `react ^18.3.1`, `react-router-dom ^6.28.1` | Vite production build verified |
| **Language / Build** | TypeScript + Vite | `typescript ^5.7.2`, `vite ^6.0.5` | `tsc -b && vite build` verified |
| **Styling / Icons** | Tailwind CSS + PostCSS + Lucide React | `tailwindcss ^3.4.17`, `lucide-react ^0.468.0` | — |
| **HTTP (Frontend)** | Axios + native Fetch SSE | `axios ^1.7.9` | — |
| **Voice Input** | Browser Web Speech API (`SpeechRecognition` / `webkitSpeechRecognition`) | Browser-native | `ta-IN` default + `en-IN` fallback |

---

## C. Data Model

All **15** SQLAlchemy tables defined in `backend/app/models/models.py`:

> **Important note on Order Items:** There is **no separate `order_items` table**. Ordered line items (including unit price, customization snapshot, notes, and dietary/allergen flags) are stored immutably inside the JSON column `orders.items_snapshot` at placement time so historical order totals remain accurate even if menus or prices change later.

| Table | Primary Key | Key Foreign Keys | Purpose |
| :--- | :--- | :--- | :--- |
| `users` | `id` (Integer) | `assigned_restaurant_id → restaurants.id` (`SET NULL`) | Accounts, RBAC role (`customer` \| `restaurant_staff` \| `admin`), city/address/lat/lng, dietary & allergen profile, consented health sensitivities, loyalty counters. |
| `restaurants` | `id` (String, original dataset ID) | — | Restaurant metadata, `latitude`/`longitude`, nullable `delivery_radius_km` & `serviceable_areas`, cuisines (JSON), open/active flags, `raw_metadata`. |
| `dishes` | `id` (String, original dataset ID) | `restaurant_id → restaurants.id` (`CASCADE`) | Menu items, price, `dietary_type`, nullable `allergens` (`NULL` = unknown!), `allergens_declared`, `spice_level`, `is_hidden_duplicate`, `customization_options` (JSON). |
| `carts` | `id` (Integer) | `user_id → users.id` (`CASCADE`, unique) | One active cart per user. |
| `cart_items` | `id` (Integer) | `cart_id → carts.id`, `restaurant_id → restaurants.id`, `dish_id → dishes.id` (`CASCADE`) | Active cart lines with quantity, customization JSON, cost, and notes. |
| `order_confirmations` | `confirmation_id` (String) | `user_id → users.id` (`CASCADE`) | Single-use, TTL-limited, cart-snapshot-hashed checkout confirmations. |
| `orders` | `id` (String, e.g. `TG-XXXXXXXX`) | `user_id → users.id` (`CASCADE`), `restaurant_id → restaurants.id` (`SET NULL`), `confirmation_id → order_confirmations.confirmation_id` (unique) | Orders with `items_snapshot` (JSON), pricing breakdown, status lifecycle, `status_history` (JSON), two-sided OTP fields (`delivery_otp_code`, `delivery_otp_salt`, `delivery_otp_hash`, `delivery_otp_verified`, `delivery_otp_attempts`, `delivery_otp_locked`, `staff_delivery_claimed_at`), wellness reminders, idempotency key. |
| `delivery_disputes` | `id` (Integer) | `order_id → orders.id` (`CASCADE`), `user_id → users.id` (`CASCADE`), `restaurant_id → restaurants.id` (`SET NULL`), `resolved_by_user_id → users.id` (`SET NULL`) | `NOT_RECEIVED` / `RECEIVED_WITH_ISSUE` reports with customer report, staff claim snapshot, status, and admin resolution. |
| `order_audit_logs` | `id` (Integer) | `order_id → orders.id` (`CASCADE`), `actor_user_id → users.id` (`SET NULL`) | Append-only audit trail for order placements, status transitions, blocked `DELIVERED` bypasses, OTP attempts/lockouts, and dispute resolutions. |
| `reviews` | `id` (Integer) | `user_id → users.id` (`CASCADE`), `order_id → orders.id` (`CASCADE`, unique), `restaurant_id → restaurants.id` (`CASCADE`), `dish_id → dishes.id` (`SET NULL`) | One review per delivered order (editable via `PUT`), with 4 rating dimensions + overall rating. |
| `coupons` | `id` (Integer) | `user_id → users.id` (`CASCADE`, nullable) | Global platform coupons (`user_id=NULL`) and personal milestone reward coupons. |
| `reward_transactions` | `id` (Integer) | `user_id → users.id` (`CASCADE`), `order_id → orders.id` (`SET NULL`) | Loyalty point earn/milestone/bonus ledger (idempotent per order). |
| `chat_sessions` | `id` (String) | `user_id → users.id` (`CASCADE`) | Per-user AI Genie conversation sessions and active constraint JSON. |
| `chat_messages` | `id` (Integer) | `session_id → chat_sessions.id` (`CASCADE`) | Stored turns with `tool_calls`, `tool_results`, `food_cards`, and `confirmation_data` JSON. |
| `dataset_import_logs` | `id` (Integer) | — | File SHA-256 hash tracking, import counts, schema mismatch notes, and errors. |

### Mermaid ER Diagram

```mermaid
erDiagram
    users ||--o| carts : owns
    users ||--o{ order_confirmations : creates
    users ||--o{ orders : places
    users ||--o{ delivery_disputes : reports
    users ||--o{ delivery_disputes : "resolves (admin)"
    users ||--o{ order_audit_logs : "acts in"
    users ||--o{ reviews : writes
    users ||--o{ coupons : "receives personal"
    users ||--o{ reward_transactions : earns
    users ||--o{ chat_sessions : owns

    restaurants ||--o{ users : "assigned staff"
    restaurants ||--o{ dishes : serves
    restaurants ||--o{ cart_items : referenced_by
    restaurants ||--o{ orders : fulfills
    restaurants ||--o{ delivery_disputes : involves
    restaurants ||--o{ reviews : receives

    dishes ||--o{ cart_items : selected_in
    dishes ||--o{ reviews : reviewed_in

    carts ||--o{ cart_items : contains

    order_confirmations ||--o| orders : authorizes
    orders ||--o{ delivery_disputes : has
    orders ||--o{ order_audit_logs : logs
    orders ||--o| reviews : receives
    orders ||--o{ reward_transactions : grants

    chat_sessions ||--o{ chat_messages : contains
```

---

## D. API Architecture

All routes verified directly from FastAPI routers in `backend/main.py` and `backend/app/api/*.py`.

### Root & Health
| Method | Path | Auth | Roles |
| :--- | :--- | :--- | :--- |
| `GET` | `/` | None | Public |
| `GET` | `/health` | None | Public |

### Evaluation (`/api/eval`)
| Method | Path | Auth | Roles |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/eval/token` | None | Public (mints isolated `customer` user + JWT usable on FastAPI & `/mcp`) |

### Authentication (`/api/auth`)
| Method | Path | Auth | Roles |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | None | Public (always creates `customer`) |
| `POST` | `/api/auth/login` | None | Public (validates `expected_role` & staff `restaurant_id`) |
| `POST` | `/api/auth/logout` | Bearer JWT | Any authenticated |
| `GET` | `/api/auth/me` | Bearer JWT | Any authenticated |

### Users (`/api/users`)
| Method | Path | Auth | Roles |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/users/profile` | Bearer JWT | Any authenticated (own profile) |
| `PUT` | `/api/users/profile` | Bearer JWT | Any authenticated (own profile) |
| `PUT` | `/api/users/preferences` | Bearer JWT | Any authenticated (alias of profile update) |
| `GET` | `/api/users/dashboard` | Bearer JWT | Any authenticated |

### Restaurants, Search & Recommendations (`/api`)
| Method | Path | Auth | Roles |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/location/cities` | None | Public (reads unique cities from `dataset/intents.json`) |
| `GET` | `/api/dataset-status` | None | Public |
| `GET` | `/api/search` | Optional JWT | Dish-first grouped search with discovery location rules |
| `GET` | `/api/restaurants` | Optional JWT | Directory & dish-first search |
| `GET` | `/api/restaurants/{restaurant_id}` | Optional JWT | Public / location-enriched when signed in |
| `GET` | `/api/restaurants/{restaurant_id}/menu` | Optional JWT | Public / safety-evaluated when signed in |
| `GET` | `/api/dishes` | Optional JWT | Dish search |
| `GET` | `/api/dishes/{dish_id}` | Optional JWT | Dish detail with safety checks |
| `GET` | `/api/recommendations` | Bearer JWT | Any authenticated |
| `POST` | `/api/budget-planner` | Bearer JWT | Any authenticated |

### Cart (`/api/cart`)
| Method | Path | Auth | Roles |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/cart` | Bearer JWT | Any authenticated (own cart) |
| `POST` | `/api/cart/items` | Bearer JWT | Any authenticated (allergen/diet/open/customization checks) |
| `PUT` | `/api/cart/items/{item_id}` | Bearer JWT | Any authenticated (own cart) |
| `DELETE` | `/api/cart/items/{item_id}` | Bearer JWT | Any authenticated (own cart) |
| `DELETE` | `/api/cart/clear` | Bearer JWT | Any authenticated (own cart) |

### Orders, Two-Sided OTP & Disputes (`/api/orders`)
| Method | Path | Auth | Roles |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/orders/preview` | Bearer JWT | Any authenticated (strict delivery eligibility check) |
| `POST` | `/api/orders/place` | Bearer JWT | Any authenticated (re-validates confirmation + delivery) |
| `GET` | `/api/orders` | Bearer JWT | Any authenticated (own orders; OTP visible to owner only) |
| `GET` | `/api/orders/{order_id}` | Bearer JWT | Owner, assigned staff, or admin |
| `GET` | `/api/orders/{order_id}/track` | Bearer JWT | Owner, assigned staff, or admin |
| `POST` | `/api/orders/{order_id}/advance` | Bearer JWT | `restaurant_staff` (own rest) or `admin` (stops at `AWAITING_CONFIRMATION`) |
| `POST` | `/api/orders/{order_id}/status` | Bearer JWT | `restaurant_staff` (own rest) or `admin` (direct `DELIVERED` blocked `403`) |
| `POST` | `/api/orders/{order_id}/claim-delivered` | Bearer JWT | `restaurant_staff` (own rest) or `admin` (sets `AWAITING_CONFIRMATION`) |
| `POST` | `/api/orders/{order_id}/confirm-delivery-otp` | Bearer JWT | `restaurant_staff` (own rest) or `admin` (verifies OTP → `DELIVERED`) |
| `POST` | `/api/orders/{order_id}/customer-confirm` | Bearer JWT | Order owner only (from `AWAITING_CONFIRMATION` → `DELIVERED`) |
| `POST` | `/api/orders/{order_id}/disputes` | Bearer JWT | Order owner only (`NOT_RECEIVED` / `RECEIVED_WITH_ISSUE`) |
| `POST` | `/api/orders/{order_id}/cancel` | Bearer JWT | Owner, assigned staff, or admin (`PLACED`/`ACCEPTED`/`PREPARING`) |
| `POST` | `/api/orders/{order_id}/mark-eaten` | Bearer JWT | Order owner only (`DELIVERED` orders) |

### Rewards (`/api/rewards`) & Reviews (`/api/reviews`)
| Method | Path | Auth | Roles |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/rewards` | Bearer JWT | Any authenticated |
| `GET` | `/api/rewards/coupons` | Bearer JWT | Any authenticated |
| `GET` | `/api/rewards/apply-preview` | Bearer JWT | Any authenticated |
| `POST` | `/api/reviews` | Bearer JWT | Order owner (`DELIVERED`, unique per order) |
| `PUT` | `/api/reviews/order/{order_id}` | Bearer JWT | Review owner |
| `GET` | `/api/reviews` | None | Public (sanitized feedback) |
| `GET` | `/api/reviews/mine` | Bearer JWT | Any authenticated |
| `GET` | `/api/reviews/restaurant/{restaurant_id}` | None | Public |
| `GET` | `/api/reviews/dish/{dish_id}` | None | Public |

### AI Genie Chat (`/api/chat`)
| Method | Path | Auth | Roles |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/chat/sessions` | Bearer JWT | Any authenticated (own sessions) |
| `GET` | `/api/chat/sessions/{session_id}` | Bearer JWT | Session owner |
| `POST` | `/api/chat/message` | Bearer JWT | Any authenticated |
| `POST` | `/api/chat/stream` | Bearer JWT | Any authenticated (SSE stream) |

### Restaurant Staff (`/api/staff`)
| Method | Path | Auth | Roles |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/staff/dashboard` | Bearer JWT | `restaurant_staff` (own rest) or `admin` |
| `GET` | `/api/staff/orders` | Bearer JWT | `restaurant_staff` (own rest) or `admin` |
| `GET` | `/api/staff/orders/{order_id}` | Bearer JWT | `restaurant_staff` (own rest) or `admin` |
| `POST` | `/api/staff/orders/{order_id}/status` | Bearer JWT | `restaurant_staff` (own rest) or `admin` (direct `DELIVERED` blocked `403`) |
| `POST` | `/api/staff/orders/{order_id}/claim-delivered` | Bearer JWT | `restaurant_staff` (own rest) or `admin` |
| `POST` | `/api/staff/orders/{order_id}/confirm-delivery-otp` | Bearer JWT | `restaurant_staff` (own rest) or `admin` |
| `PATCH` | `/api/staff/restaurant` | Bearer JWT | `restaurant_staff` (own rest; cannot set `is_active`) or `admin` |
| `GET` | `/api/staff/menu` | Bearer JWT | `restaurant_staff` (own rest) or `admin` |
| `POST` | `/api/staff/menu/dishes` | Bearer JWT | `restaurant_staff` (own rest) or `admin` |
| `PUT` | `/api/staff/menu/dishes/{dish_id}` | Bearer JWT | `restaurant_staff` (own rest) or `admin` |
| `DELETE` | `/api/staff/menu/dishes/{dish_id}` | Bearer JWT | `restaurant_staff` (own rest) or `admin` |

### Admin (`/api/admin`)
| Method | Path | Auth | Roles |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/admin/overview` | Bearer JWT | `admin` only |
| `GET` | `/api/admin/users` | Bearer JWT | `admin` only |
| `POST` | `/api/admin/users` | Bearer JWT | `admin` only |
| `PATCH` | `/api/admin/users/{user_id}/role` | Bearer JWT | `admin` only |
| `GET` | `/api/admin/restaurants` | Bearer JWT | `admin` only |
| `POST` | `/api/admin/restaurants` | Bearer JWT | `admin` only |
| `PUT` | `/api/admin/restaurants/{restaurant_id}` | Bearer JWT | `admin` only |
| `POST` | `/api/admin/restaurants/{restaurant_id}/dishes` | Bearer JWT | `admin` only |
| `PUT` | `/api/admin/dishes/{dish_id}` | Bearer JWT | `admin` only |
| `GET` | `/api/admin/orders` | Bearer JWT | `admin` only |
| `POST` | `/api/admin/orders/{order_id}/status` | Bearer JWT | `admin` only (direct `DELIVERED` still blocked `403`) |
| `GET` | `/api/admin/audit-logs` | Bearer JWT | `admin` only |
| `GET` | `/api/admin/disputes` | Bearer JWT | `admin` only |
| `POST` | `/api/admin/disputes/{dispute_id}/resolve` | Bearer JWT | `admin` only |
| `POST` | `/api/admin/import-dataset` | Bearer JWT | `admin` only |
| `GET` | `/api/admin/import-logs` | Bearer JWT | `admin` only |

---

## E. MCP Architecture

Verified directly from `mcp-server/server.py` and `mcp-server/tools/order_tools.py`.

- **Transport:** Streamable HTTP mounted at `/mcp` (`stateless_http=True`), compatible with both Python MCP SDK 2.x (`MCPServer`) and 1.x (`FastMCP`). Note: Starlette's `Mount("/mcp")` returns `307 Temporary Redirect` to `/mcp/`, so MCP clients should prefer `http://localhost:8001/mcp/` (trailing slash).
- **Authentication:** `BearerAuthASGIMiddleware` requires `Authorization: Bearer <JWT>` on all paths except `/`, `/health`, and `OPTIONS` (unauthenticated requests return `401`), verifies `type == "access"` and `sub` using the shared `JWT_SECRET_KEY`/`JWT_ALGORITHM`, and stores the raw token in `current_bearer_token` (`ContextVar`) for forwarding to the FastAPI backend.
- **Live verification status:** Verified end-to-end with the official Python MCP SDK (`streamable_http_client` + `ClientSession`) using a token minted by `POST /api/eval/token` against isolated ports (`:18000` backend / `:18001/mcp` MCP server). Confirmed `CustomizationInput` typed schema inside `add_to_cart.input_schema`.
- **Note on Genie Agent coupling:** `backend/app/services/ai_agent.py` currently calls internal service functions via `_execute_tool()` sharing the same 8 tool names and backend rules **in-process**, rather than opening an HTTP loopback request to `:8001/mcp`.

### Exact 8 Registered MCP Tools

| # | Tool Name | Backend Endpoint Called | Purpose |
| :---: | :--- | :--- | :--- |
| 1 | `search_restaurants` | `GET /api/restaurants` | Search restaurants by query, cuisine, city, price, dietary flags, rating, or open status. |
| 2 | `get_menu` | `GET /api/restaurants/{restaurant_id}/menu` | Fetch a restaurant's menu with dietary, allergen (`unknown != safe`), spice, and explanation metadata. |
| 3 | `add_to_cart` | `POST /api/cart/items` | Add a dish with validated customizations while enforcing allergen, dietary, and open-restaurant guardrails. |
| 4 | `view_cart` | `GET /api/cart` | View cart items and transparent pricing breakdown (food, customizations, delivery, discount, tax, total). |
| 5 | `preview_order` | `POST /api/orders/preview` | Generate a user-bound, cart-snapshot-hashed, TTL-limited, single-use `confirmation_id` (and validate delivery coverage). |
| 6 | `place_order` | `POST /api/orders/place` | Place an order strictly after explicit confirmation using `confirmation_id` and optional `idempotency_key`. |
| 7 | `track_order` | `GET /api/orders/{order_id}/track` or `GET /api/orders` | Track a specific order or list the authenticated user's orders and statuses. |
| 8 | `cancel_order` | `POST /api/orders/{order_id}/cancel` | Cancel an active order owned by the user (permitted before `OUT_FOR_DELIVERY`). |

---

## F. Design Trade-offs

1. **FastAPI for Backend APIs:** Fast automatic OpenAPI docs, Pydantic v2 validation, dependency-injected RBAC (`get_current_user`, `require_staff_or_admin`, `require_admin`), and async SSE streaming for AI chat. Trade-off: requires an ASGI server (`uvicorn`) and explicit CORS configuration.
2. **React + TypeScript + Vite Frontend:** Strong typing aligned with backend schemas (`frontend/src/types/index.ts`), fast builds, and clean role-specific dashboards. Trade-off: client-side Web Speech API voice capture varies by browser and requires HTTPS or `localhost`.
3. **SQLite Local Default + PostgreSQL Readiness:** Zero-setup local development (`twiggy_genie.db`) with `psycopg2-binary` and SQLAlchemy 2.0 ready for PostgreSQL via `DATABASE_URL`, plus idempotent `ALTER TABLE` startup migrations (`ensure_schema_migrations()`). Trade-off: SQLite lacks full concurrent write scaling and uses JSON columns rather than PostgreSQL `JSONB` indexing; no Alembic migration history exists yet.
4. **Dataset Preservation & Schema-Adaptive Importing:** `import_dataset.py` keeps exact dataset restaurant/dish IDs, stores unknown fields in `raw_metadata`, uses SHA-256 deduplication logs, treats missing allergens as `NULL` (`unknown != safe`), and uses `dishes.is_hidden_duplicate` for non-destructive menu deduplication (preserving all 3,000 rows while hiding 882 redundant duplicates). Trade-off: schema drift requires inspecting `dataset_import_logs` and running optional data-cleanup scripts manually.
5. **Separated Discovery vs. Checkout Delivery Validation:** Discovery (`check_restaurant_discovery_visibility()`) shows verified deliverable restaurants plus same-city restaurants clearly marked `unverified` (never hiding same-city restaurants purely because radii aren't configured yet, and dynamically reading cities from `dataset/intents.json`). Checkout (`check_restaurant_delivery_eligibility()`) stays strictly enforced and blocks unverified/out-of-range orders. Trade-off: live orders on the 120 dataset restaurants require admin/staff to configure real `delivery_radius_km` or `serviceable_areas` first.
6. **Backend-Enforced RBAC & Two-Sided Delivery OTP:** All authorization, restaurant-ownership checks, status transitions, OTP verification (`hmac.compare_digest` on salted SHA-256 hash, 5-attempt lockout, replay protection), and dispute resolutions execute server-side with `order_audit_logs`. Plaintext `delivery_otp_code` is temporarily stored while active so the authenticated order owner can view it, then cleared upon verification/cancellation/resolution.
7. **Deterministic Rule-Based Agent vs. Live LLM Tool Calling:** Running `_run_rule_agent` + `query_parser.py` in demo mode guarantees zero API cost, low latency, deterministic safety enforcement, and reliable Tamil/Tanglish/English parsing even offline without external LLM keys. Trade-off: less flexible than an LLM on open-ended phrasing; OpenAI-compatible tool calling activates only when configured (`GEMINI_API_KEY` config exists in `config.py` but is not yet wired to a live caller in `ai_agent.py`).
8. **Thin MCP Wrapper Over REST:** Delegating every MCP tool call over HTTP with forwarded Bearer JWT keeps business logic, safety guardrails, and audit logging in one place with zero duplicated rules, at the cost of one local network hop per tool call.
