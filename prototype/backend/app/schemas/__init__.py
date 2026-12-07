"""Validated API request and response models."""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class EventCreate(BaseModel):
    """Accept only synthetic event metadata, never credential material."""

    model_config = ConfigDict(extra="forbid")

    event_type: str = Field(min_length=1, max_length=80)
    resource_type: Literal[
        "decoy_credential",
        "canary_file",
        "decoy_endpoint",
        "decoy_admin",
    ]
    resource_id: str = Field(min_length=1, max_length=120)
    credential_id: str | None = Field(default=None, max_length=120)
    journey_id: str | None = Field(default=None, max_length=120)
    actor_label: str | None = Field(default=None, max_length=80)


class SecurityEventRead(BaseModel):
    id: int
    event_type: str
    resource_type: str
    resource_id: str
    credential_id: str | None
    journey_id: str | None
    actor_label: str | None
    occurred_at: datetime
    severity: str
    confidence: float
    detection_reason: str | None
    previous_hash: str | None
    integrity_hash: str


class IncidentRead(BaseModel):
    id: int
    event_id: int
    title: str
    summary: str
    severity: str
    confidence: float
    status: str
    created_at: datetime


class DecoyCredentialRead(BaseModel):
    id: str
    name: str
    resource_type: str
    description: str
    active: bool
    planted_at: datetime


class JourneyRead(BaseModel):
    journey_id: str
    event_count: int
    events: list[SecurityEventRead]


class EvidenceVerification(BaseModel):
    event_id: int
    valid: bool
    verified_through_event_id: int | None
    message: str
