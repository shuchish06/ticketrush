"""Health-check endpoint."""

from fastapi import APIRouter
from fastapi.responses import JSONResponse

from app.core.config import get_settings

router = APIRouter(tags=["health"])


@router.get("/health")
async def health_check() -> JSONResponse:
    settings = get_settings()
    return JSONResponse({"status": "ok", "environment": settings.ENVIRONMENT})
