"""Deterministic, explainable rules for synthetic decoy interactions."""

from dataclasses import dataclass

from app.models import DecoyCredential


@dataclass(frozen=True)
class DetectionResult:
    severity: str
    confidence: float
    reason: str | None
    incident_title: str | None
    incident_summary: str | None
    rule_id: str | None = None


_SEVERITY_ORDER = ("low", "medium", "high", "critical")


def _escalate_severity(severity: str) -> str:
    try:
        index = _SEVERITY_ORDER.index(severity.lower())
    except ValueError:
        return severity
    return _SEVERITY_ORDER[min(index + 1, len(_SEVERITY_ORDER) - 1)]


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
            rule_id="RULE-DECOY-CRED-001",
        )
    return DetectionResult(
        severity="low",
        confidence=0.60,
        reason=None,
        incident_title=None,
        incident_summary=None,
        rule_id=None,
    )


def evaluate_detection_rules(
    *,
    resource_type: str,
    resource_id: str,
    credential: DecoyCredential | None,
    resource_active: bool = True,
    recent_related_count: int = 0,
) -> DetectionResult:
    """Apply deterministic rule-based detection across all synthetic decoy types."""
    if resource_type == "decoy_credential" and credential is not None and credential.active:
        result = detect_interaction(credential)
    elif credential is not None and credential.active and resource_type in (
        "decoy_endpoint",
        "decoy_admin",
    ):
        result = DetectionResult(
            severity="critical",
            confidence=0.95,
            reason=(
                f"Planted synthetic decoy credential '{credential.id}' was presented "
                f"against decoy resource '{resource_id}' ({resource_type})."
            ),
            incident_title="Decoy credential used against trap endpoint",
            incident_summary=(
                f"Observed use of synthetic decoy credential '{credential.id}' at "
                f"'{resource_id}'. This indicates decoy interaction across resources, "
                "not confirmed credential theft or attacker identity."
            ),
            rule_id="RULE-DECOY-CRED-REPLAY-002",
        )
    elif resource_type == "decoy_db_credential" and resource_active:
        result = DetectionResult(
            severity="high",
            confidence=0.94,
            reason=(
                f"Interaction with synthetic fake database credential '{resource_id}' "
                "was observed."
            ),
            incident_title="Fake database credential interaction",
            incident_summary=(
                f"A recorded event referenced synthetic database credential '{resource_id}'. "
                "No real database credential was exposed; this is an isolated deception alert."
            ),
            rule_id="RULE-DECOY-DB-001",
        )
    elif resource_type == "canary_file" and resource_active:
        result = DetectionResult(
            severity="medium",
            confidence=0.85,
            reason=(
                f"Access to synthetic canary file '{resource_id}' was observed. "
                "File access alone does not prove credential extraction or data exfiltration."
            ),
            incident_title="Synthetic canary file access",
            incident_summary=(
                f"A recorded event accessed canary file '{resource_id}'. "
                "This establishes file access only and does not prove credential theft or data exfiltration."
            ),
            rule_id="RULE-CANARY-FILE-001",
        )
    elif resource_type == "decoy_config" and resource_active:
        result = DetectionResult(
            severity="medium",
            confidence=0.88,
            reason=(
                f"Access to synthetic developer configuration file '{resource_id}' was observed. "
                "Configuration access alone does not prove extraction or exfiltration."
            ),
            incident_title="Synthetic developer config access",
            incident_summary=(
                f"A recorded event interacted with synthetic config '{resource_id}'. "
                "No real secrets exist in this file, and access does not prove data exfiltration."
            ),
            rule_id="RULE-DECOY-CONFIG-001",
        )
    elif resource_type == "decoy_admin" and resource_active:
        result = DetectionResult(
            severity="high",
            confidence=0.90,
            reason=f"Interaction with decoy admin page '{resource_id}' was observed.",
            incident_title="Decoy admin portal interaction",
            incident_summary=(
                f"A recorded event targeted decoy admin interface '{resource_id}'. "
                "No administrative privileges exist on this synthetic facade."
            ),
            rule_id="RULE-DECOY-ADMIN-001",
        )
    elif resource_type == "decoy_endpoint" and resource_active:
        result = DetectionResult(
            severity="medium",
            confidence=0.82,
            reason=(
                f"Interaction with decoy internal endpoint '{resource_id}' was observed."
            ),
            incident_title="Decoy internal endpoint probe",
            incident_summary=(
                f"A recorded event interacted with synthetic internal endpoint '{resource_id}'. "
                "No real internal service or customer data was reachable."
            ),
            rule_id="RULE-DECOY-ENDPOINT-001",
        )
    else:
        result = detect_interaction(credential)

    # Rule: Repeated suspicious interactions (3+ observed total including current event)
    if recent_related_count >= 2 and result.reason is not None:
        total_seen = recent_related_count + 1
        escalated_severity = _escalate_severity(result.severity)
        escalated_confidence = min(round(result.confidence + 0.02, 2), 0.99)
        return DetectionResult(
            severity=escalated_severity,
            confidence=escalated_confidence,
            reason=(
                f"{result.reason} Repeated suspicious interaction pattern detected "
                f"({total_seen} related events observed; does not confirm same attacker identity)."
            ),
            incident_title=f"Repeated activity: {result.incident_title}",
            incident_summary=(
                f"{result.incident_summary} Repeated activity rule matched "
                f"({total_seen} related synthetic events observed)."
            ),
            rule_id=f"{result.rule_id}+RULE-REPEATED-ACTIVITY-001",
        )

    return result
