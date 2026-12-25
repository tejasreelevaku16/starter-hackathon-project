"""SOC dashboard summary statistics endpoint."""

from fastapi import APIRouter

from app.services.dashboard import get_dashboard_stats

router = APIRouter(prefix="/dashboard", tags=["dashboard"])


@router.get("/stats")
def read_dashboard_stats() -> dict:
    return get_dashboard_stats()
