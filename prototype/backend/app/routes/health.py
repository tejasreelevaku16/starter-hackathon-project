"""Backend health check."""

from fastapi import APIRouter

from app.database import get_connection

router = APIRouter(tags=["health"])


@router.get("/health")
def health_check() -> dict[str, str]:
    with get_connection() as connection:
        connection.execute("SELECT 1").fetchone()
    return {"status": "healthy", "database": "connected"}
