"""Authenticated async HTTP client connecting MCP tools to the real Twiggy Genie backend."""

from contextvars import ContextVar
import os
from typing import Any, Dict, Optional
import httpx

BACKEND_API_URL = os.getenv("BACKEND_API_URL", "http://localhost:8000").rstrip("/")

# Per-request isolated Bearer token bound by auth middleware
current_bearer_token: ContextVar[Optional[str]] = ContextVar("current_bearer_token", default=None)


class BackendClientError(Exception):
    def __init__(self, message: str, status_code: int = 400):
        super().__init__(message)
        self.status_code = status_code


def _require_token() -> str:
    token = current_bearer_token.get()
    if not token:
        raise BackendClientError(
            "Authentication required. Pass Authorization: Bearer <JWT> header to the /mcp endpoint.",
            status_code=401,
        )
    return token


async def backend_request(
    method: str,
    path: str,
    params: Optional[Dict[str, Any]] = None,
    json_body: Optional[Dict[str, Any]] = None,
    token: Optional[str] = None,
) -> Dict[str, Any]:
    auth_token = token or _require_token()
    url = f"{BACKEND_API_URL}{path}"
    headers = {
        "Authorization": f"Bearer {auth_token}",
        "Accept": "application/json",
    }
    clean_params = {k: v for k, v in (params or {}).items() if v is not None}

    async with httpx.AsyncClient(timeout=20.0) as client:
        resp = await client.request(method, url, headers=headers, params=clean_params, json=json_body)

    if resp.status_code >= 400:
        try:
            detail = resp.json().get("detail", resp.text)
        except Exception:
            detail = resp.text
        raise BackendClientError(str(detail), status_code=resp.status_code)

    return resp.json()
