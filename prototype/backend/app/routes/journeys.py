"""Retrieve events correlated to a supplied credential journey identifier."""

from fastapi import APIRouter, HTTPException

from app.schemas import JourneyRead
from app.services.events import get_journey_events

router = APIRouter(prefix="/journeys", tags=["journeys"])


@router.get("/{journey_id}", response_model=JourneyRead)
def read_journey(journey_id: str) -> dict:
    events = get_journey_events(journey_id)
    if not events:
        raise HTTPException(status_code=404, detail="Journey not found.")
    return {
        "journey_id": journey_id,
        "event_count": len(events),
        "events": events,
    }
