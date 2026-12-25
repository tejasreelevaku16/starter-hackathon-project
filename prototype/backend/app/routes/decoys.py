"""Register, inspect, and toggle synthetic deception resources."""

from typing import Annotated

from fastapi import APIRouter, HTTPException, Query, status

from app.schemas import (
    DecoyResourceCreate,
    DecoyResourceRead,
    DecoyResourceStatusUpdate,
)
from app.services.decoys import (
    DuplicateDecoyResource,
    get_decoy,
    list_decoys,
    register_decoy,
    update_decoy_status,
)

router = APIRouter(prefix="/decoys", tags=["decoys"])


@router.get("", response_model=list[DecoyResourceRead])
def read_decoys(
    resource_type: Annotated[str | None, Query(max_length=80)] = None,
    active: Annotated[bool | None, Query()] = None,
) -> list[dict]:
    return list_decoys(resource_type=resource_type, active=active)


@router.get("/{decoy_id}", response_model=DecoyResourceRead)
def read_decoy(decoy_id: str) -> dict:
    decoy = get_decoy(decoy_id)
    if decoy is None:
        raise HTTPException(status_code=404, detail="Decoy resource not found.")
    return decoy


@router.post(
    "",
    response_model=DecoyResourceRead,
    status_code=status.HTTP_201_CREATED,
)
def create_decoy(decoy: DecoyResourceCreate) -> dict:
    try:
        return register_decoy(decoy.model_dump())
    except DuplicateDecoyResource as error:
        raise HTTPException(status_code=409, detail=str(error)) from error


@router.patch("/{decoy_id}/status", response_model=DecoyResourceRead)
def patch_decoy_status(
    decoy_id: str,
    payload: DecoyResourceStatusUpdate,
) -> dict:
    updated = update_decoy_status(decoy_id, payload.active)
    if updated is None:
        raise HTTPException(status_code=404, detail="Decoy resource not found.")
    return updated
