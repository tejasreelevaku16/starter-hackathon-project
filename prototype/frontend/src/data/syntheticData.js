/*
 * SYNTHETIC SAMPLE DATA ONLY
 * ---------------------------------------------------------------------------
 * This file contains clearly labelled synthetic sample data for Trust Labyrinth.
 * It is used while the local backend endpoints are unavailable or offline.
 * All hostnames, IPs, credentials, hashes, and incidents below are fictitious.
 */

export const SYNTHETIC_DASHBOARD_STATS = {
  totalEvents: 142,
  activeIncidents: 3,
  triggeredDecoyCredentials: 4,
  evidenceIntegrityStatus: "1 Failed / 5 Verified",
  activityBreakdown: [
    { label: "Canary File Access", count: 48, tone: "cyan" },
    { label: "Decoy API Key Usage", count: 31, tone: "green" },
    { label: "Synthetic Config Read", count: 39, tone: "cyan" },
    { label: "Unauthorized Endpoint Probe", count: 24, tone: "green" },
  ],
};

export const SYNTHETIC_EVENTS = [
  {
    id: "EVT-1041",
    type: "Decoy Credential Usage",
    sourceIp: "192.0.2.44",
    targetResource: "POST /synthetic-api/v1/billing-export",
    timestamp: "2026-12-07 14:12:08 UTC",
    severity: "Critical",
    status: "Alert Triggered",
    ruleMatched: "RULE-DECOY-API-001",
    details:
      "Synthetic decoy API key (TLAB-DECOY-9914) was submitted to the local decoy billing endpoint.",
  },
  {
    id: "EVT-1040",
    type: "Canary File Read",
    sourceIp: "192.0.2.44",
    targetResource: "/srv/synthetic-app/config/dev-secrets.env.decoy",
    timestamp: "2026-12-07 14:05:31 UTC",
    severity: "High",
    status: "Logged",
    ruleMatched: "RULE-CANARY-FILE-004",
    details:
      "Read access observed on synthetic developer configuration canary file containing decoy API token TLAB-DECOY-9914.",
  },
  {
    id: "EVT-1039",
    type: "Decoy SSH Key Probe",
    sourceIp: "198.51.100.19",
    targetResource: "ssh://synthetic-bastion-02",
    timestamp: "2026-12-07 13:47:15 UTC",
    severity: "High",
    status: "Alert Triggered",
    ruleMatched: "RULE-DECOY-SSH-002",
    details:
      "Authentication attempt observed using synthetic planted SSH key fingerprint SHA256:DEMO-KEY-02.",
  },
  {
    id: "EVT-1038",
    type: "Canary File Read",
    sourceIp: "203.0.113.72",
    targetResource: "/srv/synthetic-repo/.aws/decoy_credentials",
    timestamp: "2026-12-07 12:30:02 UTC",
    severity: "Medium",
    status: "Logged",
    ruleMatched: "RULE-CANARY-FILE-002",
    details:
      "Synthetic AWS-format decoy file opened during local directory enumeration.",
  },
  {
    id: "EVT-1037",
    type: "Decoy Token Replay",
    sourceIp: "198.51.100.88",
    targetResource: "GET /synthetic-api/v1/internal-users",
    timestamp: "2026-12-07 11:18:49 UTC",
    severity: "Medium",
    status: "Reviewed",
    ruleMatched: "RULE-DECOY-API-003",
    details:
      "Synthetic read-only decoy bearer token sent to internal user directory trap endpoint.",
  },
  {
    id: "EVT-1036",
    type: "Synthetic Doc Access",
    sourceIp: "192.0.2.15",
    targetResource: "/srv/synthetic-docs/Q4-Partner-Keys-Decoy.txt",
    timestamp: "2026-12-07 09:54:10 UTC",
    severity: "Low",
    status: "Closed",
    ruleMatched: "RULE-CANARY-DOC-001",
    details:
      "Scheduled synthetic backup test accessed a marked decoy document; verified as expected drill traffic.",
  },
];

export const SYNTHETIC_INCIDENTS = [
  {
    id: "INC-2026-011",
    title: "Decoy Billing API Key Used After Synthetic Config Access",
    severity: "Critical",
    detectionTime: "2026-12-07 14:12:09 UTC",
    status: "Under Investigation",
    relatedEventIds: ["EVT-1040", "EVT-1041"],
    decoyCredentialId: "TLAB-DECOY-9914",
    summary:
      "Rule-based correlation grouped a canary config file read and a subsequent decoy API request from 192.0.2.44 within 7 minutes.",
    analystNotes:
      "Confirm whether workstation 192.0.2.44 belongs to an authorized test script or an unauthorized local session.",
  },
  {
    id: "INC-2026-010",
    title: "Decoy SSH Key Authentication Attempt on Synthetic Bastion",
    severity: "High",
    detectionTime: "2026-12-07 13:47:16 UTC",
    status: "New",
    relatedEventIds: ["EVT-1039"],
    decoyCredentialId: "TLAB-SSH-DECOY-02",
    summary:
      "External test IP 198.51.100.19 attempted login with a decoy SSH key placed inside a synthetic archive.",
    analystNotes: "Awaiting initial triage by on-duty analyst.",
  },
  {
    id: "INC-2026-009",
    title: "Decoy Bearer Token Sent to Internal Directory Trap",
    severity: "Medium",
    detectionTime: "2026-12-07 11:18:50 UTC",
    status: "Escalated",
    relatedEventIds: ["EVT-1037"],
    decoyCredentialId: "TLAB-BEARER-4410",
    summary:
      "Trap endpoint recorded use of synthetic bearer token TLAB-BEARER-4410 from 198.51.100.88.",
    analystNotes:
      "Escalated to Tier-2 analyst to check local proxy logs for origin process.",
  },
  {
    id: "INC-2026-008",
    title: "Canary Document Read During Scheduled Backup Check",
    severity: "Low",
    detectionTime: "2026-12-07 09:54:12 UTC",
    status: "False Positive",
    relatedEventIds: ["EVT-1036"],
    decoyCredentialId: "N/A (Canary Document)",
    summary:
      "Automated local backup verification job scanned the synthetic documents folder.",
    analystNotes: "Marked False Positive after confirming scheduled job hash.",
  },
];

export const SYNTHETIC_CREDENTIAL_JOURNEYS = [
  {
    id: "JRN-9914",
    credentialLabel: "TLAB-DECOY-9914 (Synthetic Billing API Key)",
    relatedIncidentId: "INC-2026-011",
    sourceIp: "192.0.2.44",
    steps: [
      {
        stepNumber: 1,
        title: "Decoy Credential Planted",
        kind: "observed",
        timestamp: "2026-12-01 08:00:00 UTC",
        resource: "/srv/synthetic-app/config/dev-secrets.env.decoy",
        description:
          "Synthetic decoy API key TLAB-DECOY-9914 was placed in a fake developer configuration file inside the local deception environment.",
      },
      {
        stepNumber: 2,
        title: "Access to Configuration File Observed",
        kind: "observed",
        timestamp: "2026-12-07 14:05:31 UTC",
        resource: "Event EVT-1040 (Source IP: 192.0.2.44)",
        description:
          "File access monitor logged a read operation on dev-secrets.env.decoy. Note: File access alone does not prove credential theft.",
      },
      {
        stepNumber: 3,
        title: "Possible Credential Exposure Window",
        kind: "inferred",
        timestamp: "2026-12-07 14:05:31 -> 14:12:08 UTC",
        resource: "Rule-Based Timing & IP Correlation",
        description:
          "Inferred relationship: Same source IP (192.0.2.44) interacted with the decoy config file 6m 37s before the decoy key appeared in an API request. This link is inferred, not directly observed.",
      },
      {
        stepNumber: 4,
        title: "Subsequent Use of Decoy Credential Detected",
        kind: "observed",
        timestamp: "2026-12-07 14:12:08 UTC",
        resource: "Event EVT-1041 -> POST /synthetic-api/v1/billing-export",
        description:
          "Decoy billing endpoint directly observed API key TLAB-DECOY-9914 in the Authorization header and triggered RULE-DECOY-API-001.",
      },
      {
        stepNumber: 5,
        title: "Related Events Grouped into Incident & Analyst Investigation",
        kind: "observed",
        timestamp: "2026-12-07 14:12:09 UTC",
        resource: "Incident INC-2026-011 (Status: Under Investigation)",
        description:
          "Detection engine linked EVT-1040 and EVT-1041 into INC-2026-011 for analyst review and verification.",
      },
    ],
  },
  {
    id: "JRN-4410",
    credentialLabel: "TLAB-BEARER-4410 (Synthetic Internal Bearer Token)",
    relatedIncidentId: "INC-2026-009",
    sourceIp: "198.51.100.88",
    steps: [
      {
        stepNumber: 1,
        title: "Decoy Bearer Token Planted",
        kind: "observed",
        timestamp: "2026-12-03 10:15:00 UTC",
        resource: "/srv/synthetic-wiki/onboarding-notes.md.decoy",
        description:
          "Synthetic bearer token placed in a fake onboarding documentation file.",
      },
      {
        stepNumber: 2,
        title: "Unobserved Intermediate Transfer",
        kind: "inferred",
        timestamp: "Unknown intermediate time",
        resource: "Missing File-Read Telemetry",
        description:
          "Inferred relationship: No local file-read event was captured for this token, suggesting it may have been copied earlier or obtained outside monitored paths.",
      },
      {
        stepNumber: 3,
        title: "Decoy Token Replay Observed",
        kind: "observed",
        timestamp: "2026-12-07 11:18:49 UTC",
        resource: "Event EVT-1037 -> GET /synthetic-api/v1/internal-users",
        description:
          "Trap endpoint logged an HTTP GET using TLAB-BEARER-4410 from 198.51.100.88.",
      },
      {
        stepNumber: 4,
        title: "Escalated to Tier-2 Analyst",
        kind: "observed",
        timestamp: "2026-12-07 11:18:50 UTC",
        resource: "Incident INC-2026-009 (Status: Escalated)",
        description:
          "Analyst escalated incident to inspect local proxy and network logs.",
      },
    ],
  },
];

export const SYNTHETIC_EVIDENCE_RECORDS = [
  {
    id: "EVD-5006",
    relatedEventId: "EVT-1041",
    sha256Hash:
      "8f4c2a19e7b03d5510c92a4f8b6d1e73c4a2b90f12e3d4c5b6a79801f2e3d4a5",
    previousEventHash:
      "3d91b7e40a2c6f8814d5e9b2c7a3f104e8b2d6c9a1f3e5b7d9c2a4f6e8b0d1c3",
    verificationStatus: "Verified",
    checkedAt: "2026-12-07 14:15:00 UTC",
  },
  {
    id: "EVD-5005",
    relatedEventId: "EVT-1040",
    sha256Hash:
      "3d91b7e40a2c6f8814d5e9b2c7a3f104e8b2d6c9a1f3e5b7d9c2a4f6e8b0d1c3",
    previousEventHash:
      "a17e5c39b0d4f2861c3e5a7b9d2f4068c1a3e5b7d9f02468a1c3e5b7d9f01357",
    verificationStatus: "Verified",
    checkedAt: "2026-12-07 14:15:00 UTC",
  },
  {
    id: "EVD-5004",
    relatedEventId: "EVT-1039",
    sha256Hash:
      "a17e5c39b0d4f2861c3e5a7b9d2f4068c1a3e5b7d9f02468a1c3e5b7d9f01357",
    previousEventHash:
      "7c20f9e14b6a8d352e4f6a8c0b1d3e5f7a9c1e3b5d7f902468ace13579bdf024",
    verificationStatus: "Verified",
    checkedAt: "2026-12-07 14:15:00 UTC",
  },
  {
    id: "EVD-5003",
    relatedEventId: "EVT-1038",
    sha256Hash:
      "9999deadbeef0000111122223333444455556666777788889999aaaabbbbcccc",
    previousEventHash:
      "4b82d0f6a1c3e5790b2d4f6a8c0e21436587a9cbe0d2f416385a7c9e0b2d4f6a",
    verificationStatus: "Failed",
    checkedAt: "2026-12-07 14:15:00 UTC",
    failureReason:
      "Simulated backend mismatch: stored record hash did not match expected chain link.",
  },
  {
    id: "EVD-5002",
    relatedEventId: "EVT-1037",
    sha256Hash:
      "4b82d0f6a1c3e5790b2d4f6a8c0e21436587a9cbe0d2f416385a7c9e0b2d4f6a",
    previousEventHash:
      "1f3e5d7c9b0a246813579bdf02468ace13579bdf24680ace13579bdf02468ace",
    verificationStatus: "Verified",
    checkedAt: "2026-12-07 14:15:00 UTC",
  },
  {
    id: "EVD-5001",
    relatedEventId: "EVT-1036",
    sha256Hash:
      "1f3e5d7c9b0a246813579bdf02468ace13579bdf24680ace13579bdf02468ace",
    previousEventHash: "0000000000000000000000000000000000000000000000000000000000000000",
    verificationStatus: "Verified",
    checkedAt: "2026-12-07 14:15:00 UTC",
  },
];
