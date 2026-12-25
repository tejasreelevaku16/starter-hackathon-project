
"""List rule-generated incidents, manage status/notes, simulated containment, and exports."""

from typing import Annotated

from fastapi import APIRouter, HTTPException, Query, status

from app.schemas import (
    ContainmentActionCreate,
    ContainmentActionRead,
    IncidentDetailRead,
    IncidentNoteCreate,
    IncidentNoteRead,
    IncidentRead,
    IncidentUpdate,
)
from app.services.incidents import (
    add_incident_note,
    export_incident_bundle,
    get_incident,
    list_incidents,
    record_containment_action,
    update_incident,
)

router = APIRouter(prefix="/incidents", tags=["incidents"])


@router.get("", response_model=list[IncidentRead])
def read_incidents(
    limit: Annotated[int, Query(ge=1, le=500)] = 100,
    offset: Annotated[int, Query(ge=0)] = 0,
    status_filter: Annotated[str | None, Query(alias="status", max_length=40)] = None,
    severity: Annotated[str | None, Query(max_length=20)] = None,
) -> list[dict]:
    return list_incidents(limit, offset, status=status_filter, severity=severity)


@router.get("/{incident_id}", response_model=IncidentDetailRead)
def read_incident(incident_id: int) -> dict:
    incident = get_incident(incident_id, include_timeline=True)
    if incident is None:
        raise HTTPException(status_code=404, detail="Incident not found.")
    return incident


@router.patch("/{incident_id}", response_model=IncidentDetailRead)
def patch_incident(incident_id: int, payload: IncidentUpdate) -> dict:
    if payload.status is None and not payload.analyst_note:
        raise HTTPException(
            status_code=422,
            detail="Provide status and/or analyst_note to update the incident.",
        )
    updated = update_incident(
        incident_id,
        status=payload.status,
        analyst_note=payload.analyst_note,
        author=payload.author,
    )
    if updated is None:
        raise HTTPException(status_code=404, detail="Incident not found.")
    return updated


@router.post(
    "/{incident_id}/notes",
    response_model=IncidentNoteRead,
    status_code=status.HTTP_201_CREATED,
)
def create_incident_note(incident_id: int, payload: IncidentNoteCreate) -> dict:
    created = add_incident_note(
        incident_id,
        author=payload.author,
        note=payload.note,
    )
    if created is None:
        raise HTTPException(status_code=404, detail="Incident not found.")
    return created


@router.post(
    "/{incident_id}/containment",
    response_model=ContainmentActionRead,
    status_code=status.HTTP_201_CREATED,
)
def create_containment_action(
    incident_id: int,
    payload: ContainmentActionCreate,
) -> dict:
    try:
        action = record_containment_action(
            incident_id,
            action_type=payload.action_type,
            target_id=payload.target_id,
            summary=payload.summary,
        )
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    if action is None:
        raise HTTPException(status_code=404, detail="Incident not found.")
    return action


@router.get("/{incident_id}/export")
def export_incident(incident_id: int) -> dict:
    bundle = export_incident_bundle(incident_id)
    if bundle is None:
        raise HTTPException(status_code=404, detail="Incident not found.")
    return bundle
