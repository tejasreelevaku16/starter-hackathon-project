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
  evidenceIntegrityStatus: "1 Failed / 5 Verified (Demo)",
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
    credentialId: "TLAB-DECOY-9914",
    journeyId: "JRN-9914",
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
    credentialId: "TLAB-DECOY-9914",
    journeyId: "JRN-9914",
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
    credentialId: "TLAB-SSH-DECOY-02",
    journeyId: "JRN-SSH-02",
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
    credentialId: "TLAB-AWS-DECOY-07",
    journeyId: null,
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
    credentialId: "TLAB-BEARER-4410",
    journeyId: "JRN-4410",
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
    credentialId: null,
    journeyId: null,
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
    notesHistory: [
      {
        id: "NOTE-011-1",
        timestamp: "2026-12-07 14:18:00 UTC",
        author: "Tier-1 SOC Analyst (Demo)",
        text: "Confirm whether workstation 192.0.2.44 belongs to an authorized test script or an unauthorized local session.",
      },
    ],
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
    notesHistory: [
      {
        id: "NOTE-010-1",
        timestamp: "2026-12-07 13:50:00 UTC",
        author: "System Triage Queue (Demo)",
        text: "Awaiting initial triage by on-duty analyst.",
      },
    ],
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
    notesHistory: [
      {
        id: "NOTE-009-1",
        timestamp: "2026-12-07 11:25:00 UTC",
        author: "Tier-1 SOC Analyst (Demo)",
        text: "Escalated to Tier-2 analyst to check local proxy logs for origin process.",
      },
    ],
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
    notesHistory: [
      {
        id: "NOTE-008-1",
        timestamp: "2026-12-07 10:05:00 UTC",
        author: "SOC Lead (Demo)",
        text: "Marked False Positive after confirming scheduled job hash.",
      },
    ],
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
        eventId: "PROV-9914",
        timestamp: "2026-12-01 08:00:00 UTC",
        resourceName: "/srv/synthetic-app/config/dev-secrets.env.decoy",
        resource: "/srv/synthetic-app/config/dev-secrets.env.decoy",
        relationshipLabel: "Initial Decoy Placement",
        relationshipToNext: "Observed resource contains planted decoy token",
        description:
          "Synthetic decoy API key TLAB-DECOY-9914 was placed in a fake developer configuration file inside the local deception environment.",
      },
      {
        stepNumber: 2,
        title: "Access to Configuration File Observed",
        kind: "observed",
        eventId: "EVT-1040",
        timestamp: "2026-12-07 14:05:31 UTC",
        resourceName: "/srv/synthetic-app/config/dev-secrets.env.decoy",
        resource: "Event EVT-1040 (Source IP: 192.0.2.44)",
        relationshipLabel: "Direct File Telemetry",
        relationshipToNext: "Inferred temporal & IP correlation (6m 37s gap)",
        description:
          "File access monitor logged a read operation on dev-secrets.env.decoy. File access alone does not prove credential extraction.",
      },
      {
        stepNumber: 3,
        title: "Possible Exposure & Correlation Window",
        kind: "inferred",
        eventId: "CORR-1040-1041",
        timestamp: "2026-12-07 14:05:31 -> 14:12:08 UTC",
        resourceName: "EVT-1040 <-> EVT-1041 (IP 192.0.2.44)",
        relationshipLabel: "Inferred Correlation",
        relationshipToNext: "Preceded direct decoy API usage from same IP",
        description:
          "Inferred relationship: Same source IP (192.0.2.44) accessed the decoy config file 6m 37s before TLAB-DECOY-9914 appeared in an API request. This link is inferred from timing and IP overlap, not directly observed extraction.",
      },
      {
        stepNumber: 4,
        title: "Credential Used Against Decoy API",
        kind: "observed",
        eventId: "EVT-1041",
        timestamp: "2026-12-07 14:12:08 UTC",
        resourceName: "POST /synthetic-api/v1/billing-export",
        resource: "Event EVT-1041 -> POST /synthetic-api/v1/billing-export",
        relationshipLabel: "Direct Decoy API Telemetry",
        relationshipToNext: "Triggered correlation rule RULE-DECOY-API-001",
        description:
          "Decoy billing endpoint directly observed API key TLAB-DECOY-9914 in the Authorization header and triggered RULE-DECOY-API-001.",
      },
      {
        stepNumber: 5,
        title: "Incident Investigation Created",
        kind: "observed",
        eventId: "INC-2026-011",
        timestamp: "2026-12-07 14:12:09 UTC",
        resourceName: "Incident INC-2026-011 (Under Investigation)",
        resource: "Incident INC-2026-011 (Status: Under Investigation)",
        relationshipLabel: "Rule-Based Case Grouping",
        relationshipToNext: "Active SOC investigation",
        description:
          "Detection engine correlated EVT-1040 and EVT-1041 into INC-2026-011 for analyst review and verification.",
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
        eventId: "PROV-4410",
        timestamp: "2026-12-03 10:15:00 UTC",
        resourceName: "/srv/synthetic-wiki/onboarding-notes.md.decoy",
        resource: "/srv/synthetic-wiki/onboarding-notes.md.decoy",
        relationshipLabel: "Initial Decoy Placement",
        relationshipToNext: "Unmonitored interval before replay",
        description:
          "Synthetic bearer token placed in a fake onboarding documentation file.",
      },
      {
        stepNumber: 2,
        title: "Unobserved Intermediate Transfer",
        kind: "inferred",
        eventId: "CORR-4410-GAP",
        timestamp: "Unknown intermediate time",
        resourceName: "Missing File-Read Telemetry",
        resource: "Missing File-Read Telemetry",
        relationshipLabel: "Inferred Telemetry Gap",
        relationshipToNext: "Token subsequently observed at trap API",
        description:
          "Inferred relationship: No local file-read event was captured for this token, indicating it may have been copied earlier or obtained outside monitored paths. No file extraction is proven.",
      },
      {
        stepNumber: 3,
        title: "Decoy Token Replay Observed",
        kind: "observed",
        eventId: "EVT-1037",
        timestamp: "2026-12-07 11:18:49 UTC",
        resourceName: "GET /synthetic-api/v1/internal-users",
        resource: "Event EVT-1037 -> GET /synthetic-api/v1/internal-users",
        relationshipLabel: "Direct Decoy API Telemetry",
        relationshipToNext: "Generated incident INC-2026-009",
        description:
          "Trap endpoint logged an HTTP GET using TLAB-BEARER-4410 from 198.51.100.88.",
      },
      {
        stepNumber: 4,
        title: "Incident Escalated to Tier-2",
        kind: "observed",
        eventId: "INC-2026-009",
        timestamp: "2026-12-07 11:18:50 UTC",
        resourceName: "Incident INC-2026-009 (Escalated)",
        resource: "Incident INC-2026-009 (Status: Escalated)",
        relationshipLabel: "Rule-Based Case Grouping",
        relationshipToNext: "Pending Tier-2 proxy check",
        description:
          "Analyst escalated incident to inspect local proxy and network logs.",
      },
    ],
  },
  {
    id: "JRN-SSH-02",
    credentialLabel: "TLAB-SSH-DECOY-02 (Synthetic Bastion SSH Key)",
    relatedIncidentId: "INC-2026-010",
    sourceIp: "198.51.100.19",
    steps: [
      {
        stepNumber: 1,
        title: "Decoy SSH Private Key Planted",
        kind: "observed",
        eventId: "PROV-SSH-02",
        timestamp: "2026-12-02 09:30:00 UTC",
        resourceName: "/srv/synthetic-archive/ops-backup/id_ed25519.decoy",
        resource: "/srv/synthetic-archive/ops-backup/id_ed25519.decoy",
        relationshipLabel: "Initial Decoy Placement",
        relationshipToNext: "Key identifier registered in bastion trap",
        description:
          "Synthetic non-functional SSH decoy key pair planted inside a simulated ops backup directory.",
      },
      {
        stepNumber: 2,
        title: "SSH Authentication Probe Observed",
        kind: "observed",
        eventId: "EVT-1039",
        timestamp: "2026-12-07 13:47:15 UTC",
        resourceName: "ssh://synthetic-bastion-02",
        resource: "Event EVT-1039 -> ssh://synthetic-bastion-02",
        relationshipLabel: "Direct SSH Trap Telemetry",
        relationshipToNext: "Matched fingerprint SHA256:DEMO-KEY-02",
        description:
          "Decoy bastion logged an authentication probe presenting public key fingerprint SHA256:DEMO-KEY-02 from 198.51.100.19.",
      },
      {
        stepNumber: 3,
        title: "Origin Path Unconfirmed",
        kind: "inferred",
        eventId: "CORR-SSH-02",
        timestamp: "2026-12-02 -> 2026-12-07",
        resourceName: "Archive Access Not Observed",
        resource: "Archive Access Not Observed",
        relationshipLabel: "Inferred Association",
        relationshipToNext: "Requires workstation audit",
        description:
          "Inferred relationship: Because no file-read event preceded EVT-1039, how the decoy key reached 198.51.100.19 is unconfirmed and requires analyst review.",
      },
      {
        stepNumber: 4,
        title: "Incident Triage Opened",
        kind: "observed",
        eventId: "INC-2026-010",
        timestamp: "2026-12-07 13:47:16 UTC",
        resourceName: "Incident INC-2026-010 (New)",
        resource: "Incident INC-2026-010 (Status: New)",
        relationshipLabel: "Rule-Based Case Grouping",
        relationshipToNext: "Awaiting initial triage",
        description:
          "Detection engine opened INC-2026-010 and linked EVT-1039 for triage.",
      },
    ],
  },
];

export const SYNTHETIC_EVIDENCE_RECORDS = [
  {
    id: "EVD-5001",
    relatedEventId: "EVT-1036",
    eventTimestamp: "2026-12-07 09:54:10 UTC",
    eventType: "Synthetic Doc Access",
    targetResource: "/srv/synthetic-docs/Q4-Partner-Keys-Decoy.txt",
    sha256Hash:
      "1f3e5d7c9b0a246813579bdf02468ace13579bdf24680ace13579bdf02468ace",
    previousEventHash:
      "0000000000000000000000000000000000000000000000000000000000000000",
    verificationStatus: "Verified",
    verificationSource: "mock_demonstration",
    checkedAt: "2026-12-07 14:15:00 UTC",
  },
  {
    id: "EVD-5002",
    relatedEventId: "EVT-1037",
    eventTimestamp: "2026-12-07 11:18:49 UTC",
    eventType: "Decoy Token Replay",
    targetResource: "GET /synthetic-api/v1/internal-users",
    sha256Hash:
      "4b82d0f6a1c3e5790b2d4f6a8c0e21436587a9cbe0d2f416385a7c9e0b2d4f6a",
    previousEventHash:
      "1f3e5d7c9b0a246813579bdf02468ace13579bdf24680ace13579bdf02468ace",
    verificationStatus: "Verified",
    verificationSource: "mock_demonstration",
    checkedAt: "2026-12-07 14:15:00 UTC",
  },
  {
    id: "EVD-5003",
    relatedEventId: "EVT-1038",
    eventTimestamp: "2026-12-07 12:30:02 UTC",
    eventType: "Canary File Read",
    targetResource: "/srv/synthetic-repo/.aws/decoy_credentials",
    sha256Hash:
      "9999deadbeef0000111122223333444455556666777788889999aaaabbbbcccc",
    previousEventHash:
      "4b82d0f6a1c3e5790b2d4f6a8c0e21436587a9cbe0d2f416385a7c9e0b2d4f6a",
    verificationStatus: "Failed",
    verificationSource: "mock_demonstration",
    checkedAt: "2026-12-07 14:15:00 UTC",
    failureReason:
      "Simulated demonstration mismatch: stored record hash did not match expected chain link.",
  },
  {
    id: "EVD-5004",
    relatedEventId: "EVT-1039",
    eventTimestamp: "2026-12-07 13:47:15 UTC",
    eventType: "Decoy SSH Key Probe",
    targetResource: "ssh://synthetic-bastion-02",
    sha256Hash:
      "a17e5c39b0d4f2861c3e5a7b9d2f4068c1a3e5b7d9f02468a1c3e5b7d9f01357",
    previousEventHash:
      "7c20f9e14b6a8d352e4f6a8c0b1d3e5f7a9c1e3b5d7f902468ace13579bdf024",
    verificationStatus: "Verified",
    verificationSource: "mock_demonstration",
    checkedAt: "2026-12-07 14:15:00 UTC",
  },
  {
    id: "EVD-5005",
    relatedEventId: "EVT-1040",
    eventTimestamp: "2026-12-07 14:05:31 UTC",
    eventType: "Canary File Read",
    targetResource: "/srv/synthetic-app/config/dev-secrets.env.decoy",
    sha256Hash:
      "3d91b7e40a2c6f8814d5e9b2c7a3f104e8b2d6c9a1f3e5b7d9c2a4f6e8b0d1c3",
    previousEventHash:
      "a17e5c39b0d4f2861c3e5a7b9d2f4068c1a3e5b7d9f02468a1c3e5b7d9f01357",
    verificationStatus: "Verified",
    verificationSource: "mock_demonstration",
    checkedAt: "2026-12-07 14:15:00 UTC",
  },
  {
    id: "EVD-5006",
    relatedEventId: "EVT-1041",
    eventTimestamp: "2026-12-07 14:12:08 UTC",
    eventType: "Decoy Credential Usage",
    targetResource: "POST /synthetic-api/v1/billing-export",
    sha256Hash:
      "8f4c2a19e7b03d5510c92a4f8b6d1e73c4a2b90f12e3d4c5b6a79801f2e3d4a5",
    previousEventHash:
      "3d91b7e40a2c6f8814d5e9b2c7a3f104e8b2d6c9a1f3e5b7d9c2a4f6e8b0d1c3",
    verificationStatus: "Verified",
    verificationSource: "mock_demonstration",
    checkedAt: "2026-12-07 14:15:00 UTC",
  },
];

export const SYNTHETIC_DECEPTION_RESOURCES = [
  {
    id: "DEC-KEY-001",
    name: "Synthetic Billing API Key",
    category: "Decoy API Keys",
    resourceType: "decoy_api_key",
    decoyIdentifier: "TLAB-DECOY-9914",
    location: "Planted inside /srv/synthetic-app/config/dev-secrets.env.decoy",
    demonstrationStatus: "Triggered (Demo)",
    plantedAt: "2026-12-01 08:00:00 UTC",
    triggerCount: 1,
    lastEventId: "EVT-1041",
    description:
      "Non-privileged synthetic API key with zero access to real systems. Triggers RULE-DECOY-API-001 whenever submitted to a trap endpoint.",
  },
  {
    id: "DEC-KEY-002",
    name: "Synthetic Internal Bearer Token",
    category: "Decoy API Keys",
    resourceType: "decoy_api_key",
    decoyIdentifier: "TLAB-BEARER-4410",
    location: "Planted inside /srv/synthetic-wiki/onboarding-notes.md.decoy",
    demonstrationStatus: "Triggered (Demo)",
    plantedAt: "2026-12-03 10:15:00 UTC",
    triggerCount: 1,
    lastEventId: "EVT-1037",
    description:
      "Synthetic read-only bearer token used to detect replay attempts against decoy internal user directory APIs.",
  },
  {
    id: "DEC-FILE-001",
    name: "Developer Environment Secrets Canary",
    category: "Canary Files",
    resourceType: "canary_file",
    decoyIdentifier: "FILE-CANARY-004",
    location: "/srv/synthetic-app/config/dev-secrets.env.decoy",
    demonstrationStatus: "Triggered (Demo)",
    plantedAt: "2026-12-01 08:00:00 UTC",
    triggerCount: 1,
    lastEventId: "EVT-1040",
    description:
      "Canary .env file monitored for read/open telemetry. Contains synthetic placeholder tokens only.",
  },
  {
    id: "DEC-FILE-002",
    name: "Synthetic AWS Credentials Canary",
    category: "Canary Files",
    resourceType: "canary_file",
    decoyIdentifier: "FILE-CANARY-002",
    location: "/srv/synthetic-repo/.aws/decoy_credentials",
    demonstrationStatus: "Triggered (Demo)",
    plantedAt: "2026-12-01 09:00:00 UTC",
    triggerCount: 1,
    lastEventId: "EVT-1038",
    description:
      "Fictitious AWS credential profile file placed in a synthetic repository path to detect local enumeration.",
  },
  {
    id: "DEC-FILE-003",
    name: "Q4 Partner Keys Canary Document",
    category: "Canary Files",
    resourceType: "canary_file",
    decoyIdentifier: "FILE-CANARY-001",
    location: "/srv/synthetic-docs/Q4-Partner-Keys-Decoy.txt",
    demonstrationStatus: "Active Trap (Demo)",
    plantedAt: "2026-12-01 09:15:00 UTC",
    triggerCount: 1,
    lastEventId: "EVT-1036",
    description:
      "Decoy text document monitored for unexpected reads outside scheduled backup verification windows.",
  },
  {
    id: "DEC-ADM-001",
    name: "Fake Billing Administration Console",
    category: "Fake Admin Interfaces",
    resourceType: "decoy_admin",
    decoyIdentifier: "TRAP-ADMIN-BILLING",
    location: "https://synthetic-local/synthetic-admin/billing-console",
    demonstrationStatus: "Active Trap (Demo)",
    plantedAt: "2026-12-01 08:30:00 UTC",
    triggerCount: 0,
    lastEventId: "None observed",
    description:
      "Static synthetic login facade simulating an internal billing portal; logs authentication probes without granting access to any real service.",
  },
  {
    id: "DEC-ADM-002",
    name: "Fake Infrastructure Bastion Portal",
    category: "Fake Admin Interfaces",
    resourceType: "decoy_admin",
    decoyIdentifier: "TRAP-ADMIN-BASTION",
    location: "ssh://synthetic-bastion-02",
    demonstrationStatus: "Triggered (Demo)",
    plantedAt: "2026-12-02 09:30:00 UTC",
    triggerCount: 1,
    lastEventId: "EVT-1039",
    description:
      "Decoy SSH bastion interface capturing connection attempts using planted synthetic SSH keys.",
  },
  {
    id: "DEC-DB-001",
    name: "Fake PostgreSQL Ledger Credentials",
    category: "Fake Database Credentials",
    resourceType: "decoy_db_credential",
    decoyIdentifier: "TLAB-DB-DECOY-01",
    location: "postgres://decoy_ro@synthetic-db-trap:5432/demo_ledger",
    demonstrationStatus: "Planted (Demo)",
    plantedAt: "2026-12-02 10:00:00 UTC",
    triggerCount: 0,
    lastEventId: "None observed",
    description:
      "Synthetic database connection string pointing to an isolated local trap port; contains no real database password or host.",
  },
  {
    id: "DEC-DB-002",
    name: "Fake Redis Cache Session Credential",
    category: "Fake Database Credentials",
    resourceType: "decoy_db_credential",
    decoyIdentifier: "TLAB-REDIS-DECOY-02",
    location: "redis://synthetic-cache-trap:6379/0",
    demonstrationStatus: "Planted (Demo)",
    plantedAt: "2026-12-03 11:00:00 UTC",
    triggerCount: 0,
    lastEventId: "None observed",
    description:
      "Synthetic cache URI placed in fake deployment notes to detect lateral service discovery.",
  },
  {
    id: "DEC-API-001",
    name: "Decoy Billing Export API",
    category: "Decoy Internal APIs",
    resourceType: "decoy_endpoint",
    decoyIdentifier: "API-TRAP-BILLING-01",
    location: "POST /synthetic-api/v1/billing-export",
    demonstrationStatus: "Triggered (Demo)",
    plantedAt: "2026-12-01 08:00:00 UTC",
    triggerCount: 1,
    lastEventId: "EVT-1041",
    description:
      "Decoy HTTP endpoint returning synthetic rejection responses while logging all presented authorization tokens.",
  },
  {
    id: "DEC-API-002",
    name: "Decoy Internal Users Directory API",
    category: "Decoy Internal APIs",
    resourceType: "decoy_endpoint",
    decoyIdentifier: "API-TRAP-USERS-02",
    location: "GET /synthetic-api/v1/internal-users",
    demonstrationStatus: "Triggered (Demo)",
    plantedAt: "2026-12-03 10:15:00 UTC",
    triggerCount: 1,
    lastEventId: "EVT-1037",
    description:
      "Trap REST endpoint simulating an internal employee directory lookup service.",
  },
];
