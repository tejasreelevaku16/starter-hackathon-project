"""Validated API request and response models."""

from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator


DECOY_RESOURCE_TYPES = Literal[
    "decoy_credential",
    "decoy_db_credential",
    "canary_file",
    "decoy_endpoint",
    "decoy_admin",
    "decoy_config",
]

INCIDENT_STATUSES = Literal[
    "New",
    "Under Investigation",
    "Escalated",
    "False Positive",
    "Closed",
]

CONTAINMENT_ACTION_TYPES = Literal[
    "deactivate_synthetic_decoy",
    "flag_synthetic_session",
    "quarantine_demo_resource",
    "document_triage_hold",
]

FORBIDDEN_SECRET_PATTERNS = (
    "password=",
    "api_key=",
    "apikey=",
    "secret=",
    "bearer ",
    "aws_secret_access_key",
    "private key",
)


def _reject_secret_like_value(value: str | None) -> str | None:
    if value is None:
        return None
    lowered = value.lower()
    for pattern in FORBIDDEN_SECRET_PATTERNS:
        if pattern in lowered:
            raise ValueError(
                "Secret-like credential material is not permitted in this synthetic demo API."
            )
    return value


class EventCreate(BaseModel):
    """Accept only synthetic event metadata, never credential material."""

    model_config = ConfigDict(extra="forbid")

    event_type: str = Field(min_length=1, max_length=80)
    resource_type: DECOY_RESOURCE_TYPES
    resource_id: str = Field(min_length=1, max_length=120)
    credential_id: str | None = Field(default=None, max_length=120)
    journey_id: str | None = Field(default=None, max_length=120)
    actor_label: str | None = Field(default=None, max_length=80)

    @field_validator("event_type", "resource_id", "credential_id", "journey_id", "actor_label")
    @classmethod
    def check_no_secret_material(cls, value: str | None) -> str | None:
        return _reject_secret_like_value(value)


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
    rule_id: str | None = None
    base_rule_id: str | None = None
    repeated_activity: bool = False
    repeat_dimension: str | None = None
    repeat_count: int | None = None
    detection_window_minutes: int | None = None


class IncidentNoteCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    author: str = Field(default="SOC Analyst (Demo)", min_length=1, max_length=80)
    note: str = Field(min_length=1, max_length=1000)

    @field_validator("author", "note")
    @classmethod
    def check_no_secret_material(cls, value: str) -> str:
        return _reject_secret_like_value(value) or value


class IncidentNoteRead(BaseModel):
    id: int
    incident_id: int
    author: str
    note: str
    created_at: datetime


class ContainmentActionCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    action_type: CONTAINMENT_ACTION_TYPES
    target_id: str | None = Field(default=None, max_length=120)
    summary: str | None = Field(default=None, max_length=500)

    @field_validator("target_id", "summary")
    @classmethod
    def check_no_secret_material(cls, value: str | None) -> str | None:
        return _reject_secret_like_value(value)


class ContainmentActionRead(BaseModel):
    id: int
    incident_id: int
    action_type: str
    target_id: str | None
    summary: str
    simulated: bool
    performed_at: datetime


class IncidentUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    status: INCIDENT_STATUSES | None = None
    analyst_note: str | None = Field(default=None, max_length=1000)
    author: str | None = Field(default=None, max_length=80)

    @field_validator("analyst_note", "author")
    @classmethod
    def check_no_secret_material(cls, value: str | None) -> str | None:
        return _reject_secret_like_value(value)


class IncidentRead(BaseModel):
    id: int
    event_id: int
    title: str
    summary: str
    severity: str
    confidence: float
    status: str
    created_at: datetime
    event_type: str | None = None
    resource_id: str | None = None
    resource_name: str | None = None
    actor_label: str | None = None
    evidence_id: str | None = None
    related_event_ids: list[int] = Field(default_factory=list)
    related_incident_ids: list[int] = Field(default_factory=list)
    decoy_credential_id: str | None = None
    journey_id: str | None = None
    rule_id: str | None = None
    base_rule_id: str | None = None
    notes: list[IncidentNoteRead] = Field(default_factory=list)
    containment_actions: list[ContainmentActionRead] = Field(default_factory=list)


class IncidentDetailRead(IncidentRead):
    timeline: list[SecurityEventRead] = Field(default_factory=list)
    evidence_verification: dict[str, Any] | None = None
    limitation_notice: str = (
        "All incidents and containment actions operate strictly on the local synthetic demo environment."
    )


class DecoyCredentialRead(BaseModel):
    id: str
    name: str
    resource_type: str
    description: str
    active: bool
    planted_at: datetime


class DecoyResourceCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: str = Field(min_length=3, max_length=120, pattern=r"^[A-Za-z0-9._-]+$")
    name: str = Field(min_length=1, max_length=120)
    resource_type: DECOY_RESOURCE_TYPES
    description: str = Field(min_length=1, max_length=500)
    location: str = Field(min_length=1, max_length=240)
    category: str | None = Field(default=None, max_length=80)
    active: bool = True

    @field_validator("id", "name", "description", "location", "category")
    @classmethod
    def check_no_secret_material(cls, value: str | None) -> str | None:
        return _reject_secret_like_value(value)


class DecoyResourceStatusUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    active: bool


class DecoyResourceRead(BaseModel):
    id: str
    name: str
    resource_type: str
    category: str
    description: str
    location: str
    classification: str
    active: bool
    status: Literal["active", "inactive"]
    planted_at: datetime
    trigger_count: int = 0
    last_event_id: int | None = None
    bound_credential_ids: list[str] = Field(default_factory=list)


class DecoyCategorySummaryRead(BaseModel):
    category: str
    total_count: int
    active_count: int
    inactive_count: int


class CompanyResourceRead(BaseModel):
    id: str
    name: str
    resource_type: str
    description: str
    department: str
    location: str
    classification: str
    active: bool
    created_at: datetime


class JourneyStepRead(BaseModel):
    stepNumber: int
    title: str
    kind: Literal["observed", "inferred"]
    eventId: str | None
    timestamp: str
    resourceName: str
    resource: str
    relationshipLabel: str
    relationshipToNext: str | None = None
    associationSource: str
    description: str


class JourneyRead(BaseModel):
    journey_id: str
    event_count: int
    events: list[SecurityEventRead]
    id: str | None = None
    credential_id: str | None = None
    credentialLabel: str | None = None
    relatedIncidentId: str | None = None
    related_incident_ids: list[str] = Field(default_factory=list)
    actorLabel: str | None = None
    sourceIp: str | None = None
    observed_events: list[SecurityEventRead] = Field(default_factory=list)
    inferred_connections: list[dict[str, Any]] = Field(default_factory=list)
    inferred_actor_correlations: list[dict[str, Any]] = Field(default_factory=list)
    steps: list[JourneyStepRead] = Field(default_factory=list)
    analyst_notice: str = (
        "Correlated journey steps distinguish directly observed telemetry from inferred links. "
        "Correlation does not identify an attacker or prove credential extraction or exfiltration."
    )


class EvidenceVerification(BaseModel):
    event_id: int
    valid: bool
    verified_through_event_id: int | None
    message: str
    failed_event_id: int | None = None
    limitation_notice: str = (
        "SHA-256 hash chaining supports tamper-evident integrity checking of stored records, "
        "but is not a complete legal chain-of-custody system."
    )


class EvidenceDetailRead(BaseModel):
    event_id: int
    evidence_id: str | None = None
    related_incident_id: int | None = None
    event: SecurityEventRead
    verification: EvidenceVerification
    limitation_notice: str = (
        "SHA-256 hash chaining supports tamper-evident integrity checking of stored records, "
        "but is not a complete legal chain-of-custody system."
    )
