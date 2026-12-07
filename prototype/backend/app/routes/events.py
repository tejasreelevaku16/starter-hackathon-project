"""Create and retrieve synthetic security events."""

from fastapi import APIRouter, HTTPException, Query, status

from app.schemas import EventCreate, SecurityEventRead
from app.services.events import (
    UnknownDecoyCredential,
    list_events,
    record_event,
)

router = APIRouter(prefix="/events", tags=["events"])


@router.get("", response_model=list[SecurityEventRead])
def read_events(
    limit: int = Query(default=100, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
) -> list[dict]:
    return list_events(limit, offset)


@router.post(
    "",
    response_model=SecurityEventRead,
    status_code=status.HTTP_201_CREATED,
)
def create_event(event: EventCreate) -> dict:
    try:
        return record_event(event.model_dump())
    except UnknownDecoyCredential as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
