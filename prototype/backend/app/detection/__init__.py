"""Deterministic rules for synthetic decoy interactions."""

from dataclasses import dataclass

from app.models import DecoyCredential


@dataclass(frozen=True)
class DetectionResult:
    severity: str
    confidence: float
    reason: str | None
    incident_title: str | None
    incident_summary: str | None


def detect_interaction(
    credential: DecoyCredential | None,
) -> DetectionResult:
    """Flag observed use of a planted synthetic credential, not theft."""
    if credential is not None and credential.active:
        return DetectionResult(
            severity="high",
            confidence=0.98,
            reason="Interaction with a planted synthetic decoy credential was observed.",
            incident_title="Synthetic decoy credential interaction",
            incident_summary=(
                "A recorded event referenced a planted synthetic decoy credential. "
                "This establishes an interaction with the decoy, not credential theft."
            ),
        )
    return DetectionResult(
        severity="low",
        confidence=0.60,
        reason=None,
        incident_title=None,
        incident_summary=None,
    )
