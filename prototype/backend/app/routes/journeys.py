"""Retrieve reconstructed credential journeys and correlated event sequences."""

from typing import Annotated

from fastapi import APIRouter, HTTPException, Query

from app.schemas import JourneyRead
from app.services.journeys import get_journey_detail, list_journeys

router = APIRouter(prefix="/journeys", tags=["journeys"])
credential_journeys_router = APIRouter(
    prefix="/credential-journeys", tags=["journeys"]
)


@router.get("", response_model=list[JourneyRead])
def read_journeys(
    limit: Annotated[int, Query(ge=1, le=200)] = 100,
    include_actor_correlations: Annotated[bool, Query()] = True,
) -> list[dict]:
    return list_journeys(
        limit=limit, include_actor_correlations=include_actor_correlations
    )


@router.get("/{journey_id}", response_model=JourneyRead)
def read_journey(
    journey_id: str,
    include_actor_correlations: Annotated[bool, Query()] = True,
) -> dict:
    journey = get_journey_detail(
        journey_id, include_actor_correlations=include_actor_correlations
    )
    if journey is None:
        raise HTTPException(status_code=404, detail="Journey not found.")
    return journey


@credential_journeys_router.get("", response_model=list[JourneyRead])
def read_credential_journeys(
    limit: Annotated[int, Query(ge=1, le=200)] = 100,
    include_actor_correlations: Annotated[bool, Query()] = True,
) -> list[dict]:
    """Frontend-compatible alias returning reconstructed credential journeys."""
    return list_journeys(
        limit=limit, include_actor_correlations=include_actor_correlations
    )
