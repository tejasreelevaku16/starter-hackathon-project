"""List planted synthetic decoy credential records."""

from fastapi import APIRouter

from app.schemas import DecoyCredentialRead
from app.services.incidents import list_decoy_credentials

router = APIRouter(prefix="/credentials", tags=["credentials"])


@router.get("", response_model=list[DecoyCredentialRead])
def read_credentials() -> list[dict]:
    return list_decoy_credentials()
