
"""API endpoints for the synthetic company environment."""

from fastapi import APIRouter

from app.services.environment import get_company_environment

router = APIRouter(prefix="/environment", tags=["environment"])


@router.get("")
def read_environment() -> dict:
    return get_company_environment()
