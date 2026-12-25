"""Create and retrieve synthetic security events."""

from typing import Annotated

from fastapi import APIRouter, HTTPException, Query, status

from app.schemas import EventCreate, SecurityEventRead
from app.services.events import (
    InactiveDecoyResource,
    ResourceTypeMismatch,
    UnknownDecoyCredential,
    get_event,
    list_events,
    record_event,
)

router = APIRouter(prefix="/events", tags=["events"])


@router.get("", response_model=list[SecurityEventRead])
def read_events(
    limit: Annotated[int, Query(ge=1, le=500)] = 100,
    offset: Annotated[int, Query(ge=0)] = 0,
    event_type: Annotated[str | None, Query(max_length=80)] = None,
    resource_type: Annotated[str | None, Query(max_length=80)] = None,
    severity: Annotated[str | None, Query(max_length=20)] = None,
    journey_id: Annotated[str | None, Query(max_length=120)] = None,
    credential_id: Annotated[str | None, Query(max_length=120)] = None,
    rule_id: Annotated[str | None, Query(max_length=120)] = None,
) -> list[dict]:
    return list_events(
        limit,
        offset,
        event_type=event_type,
        resource_type=resource_type,
        severity=severity,
        journey_id=journey_id,
        credential_id=credential_id,
        rule_id=rule_id,
    )


@router.get("/{event_id}", response_model=SecurityEventRead)
def read_event(event_id: int) -> dict:
    event = get_event(event_id)
    if event is None:
        raise HTTPException(status_code=404, detail="Security event not found.")
    return event


@router.post(
    "",
    response_model=SecurityEventRead,
    status_code=status.HTTP_201_CREATED,
)
def create_event(event: EventCreate) -> dict:
    try:
        return record_event(event.model_dump())
    except (
        UnknownDecoyCredential,
        InactiveDecoyResource,
        ResourceTypeMismatch,
        ValueError,
    ) as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
