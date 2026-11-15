"""YatraGo FastAPI application entry point."""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.v1 import health as health_module
from app.api.v1.router import router as v1_router
from app.core.config import get_settings
from app.core.logging import RequestLoggingMiddleware
from app.exceptions.handlers import register_exception_handlers

settings = get_settings()

app = FastAPI(
    title="YatraGo API",
    version="1.0.0",
)

# ---------------------------------------------------------------------------
# CORS
# ---------------------------------------------------------------------------
allowed_origins = [origin.strip() for origin in settings.FRONTEND_ORIGIN.split(",") if origin.strip()]
if "http://localhost:5173" not in allowed_origins and settings.ENVIRONMENT == "development":
    allowed_origins.append("http://localhost:5173")

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)

# ---------------------------------------------------------------------------
# Request logging
# ---------------------------------------------------------------------------
app.add_middleware(RequestLoggingMiddleware)

# ---------------------------------------------------------------------------
# Exception handlers
# ---------------------------------------------------------------------------
register_exception_handlers(app)

# ---------------------------------------------------------------------------
# Routers
# ---------------------------------------------------------------------------
app.include_router(v1_router)

# Mount /health at root level (same handler as /api/v1/health)
app.add_api_route("/health", health_module.health_check, methods=["GET"], tags=["health"])
