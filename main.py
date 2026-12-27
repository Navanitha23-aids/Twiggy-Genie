"""Twiggy Genie FastAPI Application Entrypoint."""

from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api import admin, auth, cart, chat, eval as eval_api, orders, restaurants, rewards, reviews, staff, users
from app.core.config import get_settings
from app.database.session import SessionLocal, init_db
from app.services.loyalty import ensure_default_coupons
from app.utils.dataset_importer import import_dataset_directory


@asynccontextmanager
async def lifespan(app: FastAPI):
    settings = get_settings()
    init_db()
    db = SessionLocal()
    try:
        ensure_default_coupons(db)
        if settings.AUTO_IMPORT_DATASET:
            import_dataset_directory(db)
    finally:
        db.close()
    yield


settings = get_settings()
app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    description="AI-Powered Intelligent Food Ordering Platform with MCP Integration and Role-Based Access Control.",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def add_security_headers(request, call_next):
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    return response


@app.get("/health", tags=["Health"])
def health_check():
    return {
        "status": "ok",
        "service": "twiggy-genie-backend",
        "version": settings.APP_VERSION,
        "ai_mode": settings.resolved_ai_provider,
        "mcp_endpoint": settings.MCP_PUBLIC_URL,
    }


@app.get("/", tags=["Root"])
def root():
    return {
        "name": "Twiggy Genie API",
        "tagline": "Your Food. Your Preferences. Your Genie.",
        "docs": "/docs",
        "health": "/health",
        "mcp_endpoint": settings.MCP_PUBLIC_URL,
    }


# Register modular routers
app.include_router(auth.router)
app.include_router(users.router)
app.include_router(restaurants.router)
app.include_router(cart.router)
app.include_router(orders.router)
app.include_router(rewards.router)
app.include_router(reviews.router)
app.include_router(chat.router)
app.include_router(staff.router)
app.include_router(admin.router)
app.include_router(eval_api.router)
