# Twiggy Genie — System Architecture

```mermaid
flowchart LR
    U["User (Browser)"] --> FE["React + Vite + Tailwind Frontend (:5173)"]
    FE -->|"REST + SSE + JWT"| BE["FastAPI Backend (:8000)"]
    EXT["External MCP Client / MCP Inspector"] -->|"Streamable HTTP + Bearer JWT"| MCP["Official Python MCP Server (:8001/mcp)"]
    MCP -->|"Forwarded Bearer JWT"| BE
    BE --> GUARD["Security Guardrails (Dietary, Allergen, Prompt-Injection)"]
    BE --> INTEL["Food Intelligence & Budget Planner"]
    BE --> AI["AI Genie Agent (OpenAI Tool Calling / Demo Mode)"]
    AI --> BE
    BE --> DB[("SQLite (Dev) / PostgreSQL (Prod)")]
    DATA["dataset/ (JSON / JSONL / CSV)"] -->|"import_dataset.py"| DB
```

## Key Architectural Principles

1. **Single Source of Truth:** All commerce, dietary checks, allergen validation, pricing, loyalty rewards, and order lifecycle rules live in the FastAPI backend. Neither the frontend nor MCP server mocks data.
2. **Per-User Data Isolation:** Every JWT-protected endpoint and MCP tool call scopes queries strictly to `current_user.id`. The MCP server binds each request's Bearer token in an async `ContextVar` and forwards it to the backend.
3. **Mandatory Two-Step Order Confirmation:** `preview_order` generates a cryptographically random, user-bound, single-use, TTL-limited `confirmation_id` hashed to the exact cart snapshot. Any cart edit immediately invalidates pending confirmations. `place_order` re-validates hash, expiry, ownership, open status, and allergen/dietary safety atomically.
4. **Prompt-Injection Defense:** Untrusted restaurant descriptions, menu text, and customer reviews are scanned and sanitized by `app/core/security_guard.py`, stripped of script tags and zero-width characters, and fenced inside `<untrusted_data>` tags before reaching any LLM.
5. **Allergen Unknown != Safe:** Missing allergen information is persisted as `NULL` (`allergens_declared = false`) and surfaced as `unknown` with an explicit warning, never assumed safe.
6. **Non-Medical Health Awareness:** Optional user sensitivities require explicit consent (`health_consent = true`) and only trigger gentle non-medical preference reminders without blocking orders or diagnosing conditions.
