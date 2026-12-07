"""Typed records for values persisted in the local SQLite database."""

from dataclasses import dataclass
from datetime import datetime


@dataclass(frozen=True)
class SecurityEvent:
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


@dataclass(frozen=True)
class Incident:
    id: int
    event_id: int
    title: str
    summary: str
    severity: str
    confidence: float
    status: str
    created_at: datetime


@dataclass(frozen=True)
class DecoyCredential:
    id: str
    name: str
    resource_type: str
    description: str
    active: bool
    planted_at: datetime
