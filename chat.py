"""AI Genie chat endpoints with multi-turn session history and SSE streaming."""

import asyncio
import json
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from app.core.security import get_current_user
from app.database.session import get_db
from app.models.models import ChatSession, User
from app.schemas.schemas import ChatMessageRequest
from app.services.ai_agent import process_chat_message

router = APIRouter(prefix="/api/chat", tags=["AI Genie Chat"])


@router.get("/sessions")
def list_sessions(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    sessions = (
        db.query(ChatSession)
        .filter(ChatSession.user_id == current_user.id)
        .order_by(ChatSession.updated_at.desc())
        .all()
    )
    return {
        "sessions": [
            {
                "id": s.id,
                "title": s.title,
                "constraints": s.constraints or {},
                "updated_at": s.updated_at.isoformat(),
                "message_count": len(s.messages),
            }
            for s in sessions
        ]
    }


@router.get("/sessions/{session_id}")
def get_session(session_id: str, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    sess = db.query(ChatSession).filter(ChatSession.id == session_id, ChatSession.user_id == current_user.id).first()
    if not sess:
        raise HTTPException(status_code=404, detail="Chat session not found.")
    return {
        "id": sess.id,
        "title": sess.title,
        "constraints": sess.constraints or {},
        "messages": [
            {
                "id": m.id,
                "role": m.role,
                "content": m.content,
                "tool_calls": m.tool_calls or [],
                "tool_results": m.tool_results or [],
                "food_cards": m.food_cards or [],
                "confirmation": m.confirmation_data,
                "created_at": m.created_at.isoformat(),
            }
            for m in sess.messages
        ],
    }


@router.post("/message")
def chat_message(
    payload: ChatMessageRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return process_chat_message(
        db,
        current_user,
        message=payload.message,
        session_id=payload.session_id,
        confirmation_id=payload.confirmation_id,
    )


@router.post("/stream")
async def chat_stream(
    payload: ChatMessageRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Server-Sent Events streaming endpoint for AI Genie chat."""
    async def event_gen():
        def sse(event: str, data) -> str:
            return f"event: {event}\ndata: {json.dumps(data)}\n\n"

        yield sse("status", {"stage": "thinking", "message": "Genie is checking restaurants, preferences & cart..."})
        result = process_chat_message(
            db,
            current_user,
            message=payload.message,
            session_id=payload.session_id,
            confirmation_id=payload.confirmation_id,
        )

        for tc in result.get("tool_calls", []):
            yield sse("tool_call", tc)
            await asyncio.sleep(0.01)
        for tr in result.get("tool_results", []):
            yield sse("tool_result", tr)
            await asyncio.sleep(0.01)

        # Stream reply tokens smoothly
        words = result["reply"].split(" ")
        for i in range(0, len(words), 3):
            chunk = " ".join(words[i:i + 3]) + (" " if i + 3 < len(words) else "")
            yield sse("token", {"text": chunk})
            await asyncio.sleep(0.015)

        if result.get("restaurant_results"):
            yield sse("restaurant_results", {"items": result["restaurant_results"]})
        if result.get("food_cards"):
            yield sse("food_cards", {"items": result["food_cards"]})
        if result.get("confirmation"):
            yield sse("confirmation", result["confirmation"])
        yield sse("cart", result.get("cart") or {})
        yield sse("done", {
            "session_id": result["session_id"],
            "ai_mode": result["ai_mode"],
            "constraints": result.get("constraints", {}),
        })

    return StreamingResponse(
        event_gen(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )
