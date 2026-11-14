"""v1 API router — aggregates all v1 endpoint routers."""

from fastapi import APIRouter

from app.api.v1 import admin, auth, bookings, health, locations, me, routes, trips

router = APIRouter(prefix="/api/v1")

router.include_router(health.router)
router.include_router(locations.router)
router.include_router(routes.router)
router.include_router(trips.router)
router.include_router(me.router)
router.include_router(bookings.router)
router.include_router(auth.router)
router.include_router(admin.router)
