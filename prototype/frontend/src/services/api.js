import {
  SYNTHETIC_CREDENTIAL_JOURNEYS,
  SYNTHETIC_DASHBOARD_STATS,
  SYNTHETIC_DECEPTION_RESOURCES,
  SYNTHETIC_EVENTS,
  SYNTHETIC_EVIDENCE_RECORDS,
  SYNTHETIC_INCIDENTS,
} from "../data/syntheticData.js";

/*
 * Configurable Backend Base URL
 * Uses Vite's environment variable VITE_API_BASE_URL when provided,
 * otherwise defaults to http://localhost:8000 for local development.
 */
export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:8000";

const REQUEST_TIMEOUT_MS = 4000;

export function getApiConfig() {
  return {
    baseUrl: API_BASE_URL,
    timeoutMs: REQUEST_TIMEOUT_MS,
  };
}

export function formatUtcTimestamp(ts) {
  if (!ts || typeof ts !== "string") return "Unknown timestamp";
  const match = ts.match(/^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2}:\d{2})/);
  if (match) return `${match[1]} ${match[2]} UTC`;
  return ts;
}

function normalizeEventRecord(item) {
  if (!item || typeof item !== "object") {
    return item;
  }

  if ("type" in item && "targetResource" in item) {
    return {
      ...item,
      ruleId: item.ruleId || item.ruleMatched || null,
      actorLabel: item.actorLabel || null,
    };
  }

  return {
    id: String(item.id),
    rawId: item.id,
    type: item.event_type || "Unknown",
    actorLabel: item.actor_label || null,
    sourceIp: item.source_ip || "Not recorded",
    targetResource: item.resource_id || "Unknown resource",
    resourceType: item.resource_type || "Unknown",
    timestamp: item.occurred_at || "Unknown timestamp",
    severity: item.severity || "Low",
    confidence: typeof item.confidence === "number" ? item.confidence : null,
    status: item.rule_id ? "Alert Triggered" : "Logged",
    ruleId: item.rule_id || null,
    baseRuleId: item.base_rule_id || null,
    repeatedActivity: Boolean(item.repeated_activity),
    repeatDimension: item.repeat_dimension || null,
    repeatCount: item.repeat_count ?? null,
    ruleMatched: item.rule_id || item.detection_reason || "Not provided",
    credentialId: item.credential_id || null,
    journeyId: item.journey_id || null,
    previousHash: item.previous_hash || null,
    integrityHash: item.integrity_hash || null,
    details:
      item.detection_reason ||
      `Backend event recorded for ${item.resource_type || "resource"} (${item.resource_id || "unknown"}).`,
  };
}

function normalizeIncidentRecord(item) {
  if (!item || typeof item !== "object") {
    return item;
  }

  if ("detectionTime" in item && "relatedEventIds" in item) {
    return {
      ...item,
      containmentActions: item.containmentActions || [],
      timeline: item.timeline || [],
    };
  }

  const notes = Array.isArray(item.notes)
    ? item.notes.map((n) => ({
        id: String(n.id),
        timestamp: n.created_at || "Unknown timestamp",
        author: n.author || "SOC Analyst",
        text: n.note || "",
      }))
    : [];

  const containmentActions = Array.isArray(item.containment_actions)
    ? item.containment_actions.map((a) => ({
        id: String(a.id),
        actionType: a.action_type,
        targetId: a.target_id || null,
        summary: a.summary || "",
        simulated: Boolean(a.simulated),
        performedAt: a.performed_at || "Unknown timestamp",
      }))
    : [];

  const relatedEventIds = Array.isArray(item.related_event_ids)
    ? item.related_event_ids.map((id) => `EVT-${id}`)
    : item.event_id != null
    ? [`EVT-${item.event_id}`]
    : [];

  const relatedIncidentIds = Array.isArray(item.related_incident_ids)
    ? item.related_incident_ids.map((id) => `INC-${id}`)
    : [];

  const timeline = Array.isArray(item.timeline)
    ? item.timeline.map(normalizeEventRecord)
    : [];

  return {
    id: String(item.id),
    rawId: item.id,
    title: item.title || "Untitled Incident",
    severity: item.severity || "Medium",
    confidence: typeof item.confidence === "number" ? item.confidence : null,
    detectionTime: item.created_at || "Unknown timestamp",
    status: item.status || "New",
    relatedEventIds,
    relatedIncidentIds,
    journeyId: item.journey_id || null,
    ruleId: item.rule_id || null,
    baseRuleId: item.base_rule_id || null,
    decoyCredentialId: item.decoy_credential_id || "None linked",
    eventType: item.event_type || null,
    resourceId: item.resource_id || null,
    resourceName: item.resource_name || null,
    actorLabel: item.actor_label || null,
    evidenceId: item.evidence_id || (item.event_id != null ? `EVD-${item.event_id}` : null),
    summary: item.summary || "No summary returned by backend.",
    analystNotes: notes[0]?.text || "",
    notesHistory: notes,
    containmentActions,
    timeline,
    evidenceVerification: item.evidence_verification || null,
  };
}

function normalizeDecoyResourceRecord(item) {
  if (!item || typeof item !== "object") {
    return item;
  }

  if ("category" in item && "demonstrationStatus" in item) {
    return item;
  }

  const resourceType = item.resource_type || "decoy_credential";
  const categoryFallbackMap = {
    canary_file: "Canary Files",
    decoy_admin: "Fake Admin Interfaces",
    decoy_endpoint: "Decoy Internal APIs",
    decoy_db_credential: "Fake Database Credentials",
    db_credential: "Fake Database Credentials",
    decoy_config: "Synthetic Config Files",
    decoy_credential: "Decoy API Keys",
    api_credential: "Decoy API Keys",
    admin_credential: "Decoy API Keys",
  };
  const isActive =
    typeof item.active === "boolean"
      ? item.active
      : String(item.status || "").toLowerCase() === "active";
  const normalizedStatus = isActive ? "Active" : "Inactive";

  return {
    id: String(item.id),
    name: item.name || String(item.id),
    category: item.category || categoryFallbackMap[resourceType] || "Decoy API Keys",
    resourceType,
    decoyIdentifier: String(item.id),
    location: item.location || "Not provided by backend",
    classification: item.classification || "synthetic",
    active: isActive,
    status: normalizedStatus,
    demonstrationStatus: normalizedStatus,
    plantedAt: item.planted_at || "Unknown",
    triggerCount:
      typeof item.trigger_count === "number" ? item.trigger_count : null,
    lastEventId:
      item.last_event_id != null ? `EVT-${item.last_event_id}` : "None observed",
    boundCredentialIds: Array.isArray(item.bound_credential_ids)
      ? item.bound_credential_ids
      : [],
    description: item.description || "No description provided by backend.",
  };
}

async function requestWithFallback(
  endpoint,
  fallbackData,
  resourceLabel,
  transform = null
) {
  const controller = new AbortController();
  const timerId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      method: "GET",
      headers: { Accept: "application/json" },
      signal: controller.signal,
    });

    clearTimeout(timerId);

    if (!response.ok) {
      return {
        data: fallbackData,
        isSynthetic: true,
        backendAvailable: true,
        isEmpty: false,
        error: `Backend returned HTTP ${response.status} for ${resourceLabel}. Showing clearly labelled demonstration data instead.`,
      };
    }

    const text = await response.text();
    if (!text || !text.trim()) {
      return {
        data: Array.isArray(fallbackData) ? [] : null,
        isSynthetic: false,
        backendAvailable: true,
        isEmpty: true,
        error: null,
      };
    }

    const parsed = JSON.parse(text);
    const transformed = transform ? transform(parsed) : parsed;
    const isEmptyArray = Array.isArray(transformed) && transformed.length === 0;

    return {
      data: transformed,
      isSynthetic: false,
      backendAvailable: true,
      isEmpty: isEmptyArray,
      error: null,
    };
  } catch (err) {
    clearTimeout(timerId);
    const reason =
      err.name === "AbortError"
        ? "Request timed out"
        : "Backend server is not reachable";

    return {
      data: fallbackData,
      isSynthetic: true,
      backendAvailable: false,
      isEmpty: false,
      error: `${reason} (${API_BASE_URL}). Displaying clearly labelled demonstration data.`,
    };
  }
}

export async function checkBackendHealth() {
  const controller = new AbortController();
  const timerId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(`${API_BASE_URL}/api/health`, {
      method: "GET",
      signal: controller.signal,
    });
    clearTimeout(timerId);

    if (!response.ok) {
      return {
        healthy: false,
        statusText: `HTTP ${response.status}`,
      };
    }

    return {
      healthy: true,
      statusText: "Backend Connected",
    };
  } catch {
    clearTimeout(timerId);
    return {
      healthy: false,
      statusText: "Backend Offline (Demo)",
    };
  }
}

export function getDashboardStats() {
  return requestWithFallback(
    "/api/dashboard/stats",
    SYNTHETIC_DASHBOARD_STATS,
    "dashboard statistics"
  );
}

export function getEvents() {
  return requestWithFallback(
    "/api/events",
    SYNTHETIC_EVENTS,
    "security events",
    (list) => (Array.isArray(list) ? list.map(normalizeEventRecord) : [])
  );
}

/**
 * Send only allowlisted synthetic metadata to POST /api/events.
 * Never accepts or transmits passwords or unexpected fields.
 */
export async function recordSecurityEvent(eventPayload) {
  const safePayload = {
    event_type: String(eventPayload.event_type || "").slice(0, 80),
    resource_type: String(eventPayload.resource_type || "").slice(0, 80),
    resource_id: String(eventPayload.resource_id || "").slice(0, 120),
  };
  if (eventPayload.credential_id) {
    safePayload.credential_id = String(eventPayload.credential_id).slice(0, 120);
  }
  if (eventPayload.journey_id) {
    safePayload.journey_id = String(eventPayload.journey_id).slice(0, 120);
  }
  if (eventPayload.actor_label) {
    safePayload.actor_label = String(eventPayload.actor_label).slice(0, 80);
  }

  const controller = new AbortController();
  const timerId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(`${API_BASE_URL}/api/events`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(safePayload),
      signal: controller.signal,
    });
    clearTimeout(timerId);

    if (!response.ok) {
      return {
        ok: false,
        status: response.status,
        data: null,
      };
    }

    const data = await response.json();
    return {
      ok: true,
      status: response.status,
      data: normalizeEventRecord(data),
    };
  } catch {
    clearTimeout(timerId);
    return {
      ok: false,
      status: 0,
      data: null,
    };
  }
}

export function getIncidents() {
  return requestWithFallback(
    "/api/incidents",
    SYNTHETIC_INCIDENTS,
    "incidents",
    (list) => (Array.isArray(list) ? list.map(normalizeIncidentRecord) : [])
  );
}

export async function getIncidentDetail(incidentId) {
  const controller = new AbortController();
  const timerId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(
      `${API_BASE_URL}/api/incidents/${encodeURIComponent(incidentId)}`,
      {
        method: "GET",
        headers: { Accept: "application/json" },
        signal: controller.signal,
      }
    );
    clearTimeout(timerId);
    if (!response.ok) return { ok: false, data: null };
    const parsed = await response.json();
    return { ok: true, data: normalizeIncidentRecord(parsed) };
  } catch {
    clearTimeout(timerId);
    return { ok: false, data: null };
  }
}

export async function updateIncidentStatus(incidentId, nextStatus, analystNote = null) {
  const controller = new AbortController();
  const timerId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const payload = { status: nextStatus };
    if (analystNote && analystNote.trim()) {
      payload.analyst_note = analystNote.trim();
    }

    const response = await fetch(
      `${API_BASE_URL}/api/incidents/${encodeURIComponent(incidentId)}`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(payload),
        signal: controller.signal,
      }
    );

    clearTimeout(timerId);

    if (!response.ok) {
      let detail = `HTTP ${response.status}`;
      try {
        const errBody = await response.json();
        if (errBody?.detail) detail = `${detail}: ${errBody.detail}`;
      } catch {
        // Ignore parse error.
      }
      return {
        persistedToBackend: false,
        backendAvailable: true,
        isSynthetic: false,
        status: null,
        message: `Backend rejected status update (${detail}). Status was not saved.`,
      };
    }

    const updated = await response.json();
    return {
      persistedToBackend: true,
      backendAvailable: true,
      isSynthetic: false,
      data: normalizeIncidentRecord(updated),
      status: updated.status || nextStatus,
      message: "Incident status persisted to SQLite backend.",
    };
  } catch {
    clearTimeout(timerId);
    return {
      persistedToBackend: false,
      backendAvailable: false,
      isSynthetic: true,
      status: nextStatus,
      message:
        "Backend unreachable; status update applied in local demonstration state only.",
    };
  }
}

export async function addIncidentNote(incidentId, noteText, author = "SOC Analyst") {
  const controller = new AbortController();
  const timerId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(
      `${API_BASE_URL}/api/incidents/${encodeURIComponent(incidentId)}/notes`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({ note: noteText.trim(), author }),
        signal: controller.signal,
      }
    );
    clearTimeout(timerId);
    if (!response.ok) {
      return {
        persistedToBackend: false,
        message: `Backend returned HTTP ${response.status} while saving note.`,
      };
    }
    const created = await response.json();
    return {
      persistedToBackend: true,
      data: {
        id: String(created.id),
        timestamp: created.created_at,
        author: created.author,
        text: created.note,
      },
      message: "Analyst note saved to backend.",
    };
  } catch {
    clearTimeout(timerId);
    return {
      persistedToBackend: false,
      message: "Backend offline; note added to local session only.",
    };
  }
}

export async function triggerContainmentAction(
  incidentId,
  actionType,
  targetId = null,
  summary = null
) {
  const controller = new AbortController();
  const timerId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const body = { action_type: actionType };
    if (targetId && targetId.trim()) body.target_id = targetId.trim();
    if (summary && summary.trim()) body.summary = summary.trim();

    const response = await fetch(
      `${API_BASE_URL}/api/incidents/${encodeURIComponent(incidentId)}/containment`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(body),
        signal: controller.signal,
      }
    );
    clearTimeout(timerId);
    if (!response.ok) {
      let detail = `HTTP ${response.status}`;
      try {
        const err = await response.json();
        if (err?.detail) detail = `${detail}: ${err.detail}`;
      } catch {
        // ignore
      }
      return { ok: false, message: `Containment action failed (${detail}).` };
    }
    const a = await response.json();
    return {
      ok: true,
      data: {
        id: String(a.id),
        actionType: a.action_type,
        targetId: a.target_id || null,
        summary: a.summary,
        simulated: Boolean(a.simulated),
        performedAt: a.performed_at,
      },
      message: "Simulated containment action recorded on local backend.",
    };
  } catch {
    clearTimeout(timerId);
    return { ok: false, message: "Backend offline; simulated containment requires a live backend." };
  }
}

export async function exportIncidentReport(incidentId) {
  const controller = new AbortController();
  const timerId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(
      `${API_BASE_URL}/api/incidents/${encodeURIComponent(incidentId)}/export`,
      {
        method: "GET",
        headers: { Accept: "application/json" },
        signal: controller.signal,
      }
    );
    clearTimeout(timerId);
    if (!response.ok) {
      return { ok: false, data: null, message: `Export failed (HTTP ${response.status}).` };
    }
    const data = await response.json();
    return { ok: true, data, message: "Incident report exported." };
  } catch {
    clearTimeout(timerId);
    return { ok: false, data: null, message: "Backend offline; cannot export live report." };
  }
}

export function getCredentialJourneys() {
  return requestWithFallback(
    "/api/credential-journeys",
    SYNTHETIC_CREDENTIAL_JOURNEYS,
    "credential journeys"
  );
}

export async function getCredentialJourneyById(journeyId) {
  const fallback =
    SYNTHETIC_CREDENTIAL_JOURNEYS.find((j) => j.id === journeyId) || null;
  return requestWithFallback(
    `/api/journeys/${encodeURIComponent(journeyId)}`,
    fallback,
    `credential journey ${journeyId}`
  );
}

export function getEvidenceResults() {
  return requestWithFallback(
    "/api/evidence",
    SYNTHETIC_EVIDENCE_RECORDS,
    "evidence verification results"
  );
}

export async function getEvidenceManifest(incidentId = null) {
  const query = incidentId ? `?incident_id=${encodeURIComponent(incidentId)}` : "";
  const controller = new AbortController();
  const timerId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(`${API_BASE_URL}/api/evidence/manifest${query}`, {
      method: "GET",
      headers: { Accept: "application/json" },
      signal: controller.signal,
    });
    clearTimeout(timerId);
    if (!response.ok) return { ok: false, data: null };
    return { ok: true, data: await response.json() };
  } catch {
    clearTimeout(timerId);
    return { ok: false, data: null };
  }
}

export async function verifyEvidenceRecord(evidenceId) {
  const controller = new AbortController();
  const timerId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(
      `${API_BASE_URL}/api/evidence/${encodeURIComponent(evidenceId)}/verify`,
      {
        method: "GET",
        headers: { Accept: "application/json" },
        signal: controller.signal,
      }
    );

    clearTimeout(timerId);

    if (!response.ok) {
      return {
        verifiedByBackend: false,
        isSynthetic: true,
        message: `Backend verification endpoint returned HTTP ${response.status}. Showing demonstration status only; no live cryptographic verification occurred.`,
      };
    }

    const result = await response.json();
    return {
      verifiedByBackend: true,
      isSynthetic: false,
      data: result,
      message: result.message || "Verified by backend hash-chain service.",
    };
  } catch {
    clearTimeout(timerId);
    return {
      verifiedByBackend: false,
      isSynthetic: true,
      message:
        "Backend verification service is offline. No live cryptographic check was performed; displayed status is mock demonstration data.",
    };
  }
}

export function getDeceptionResources() {
  return requestWithFallback(
    "/api/decoys",
    SYNTHETIC_DECEPTION_RESOURCES,
    "deception environment resources",
    (list) => (Array.isArray(list) ? list.map(normalizeDecoyResourceRecord) : [])
  );
}

export async function updateDecoyStatus(decoyId, active) {
  const controller = new AbortController();
  const timerId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(
      `${API_BASE_URL}/api/decoys/${encodeURIComponent(decoyId)}/status`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({ active: Boolean(active) }),
        signal: controller.signal,
      }
    );
    clearTimeout(timerId);
    if (!response.ok) {
      return {
        ok: false,
        message: `Failed to update decoy status (HTTP ${response.status}).`,
      };
    }
    const updated = await response.json();
    return {
      ok: true,
      data: normalizeDecoyResourceRecord(updated),
      message: `Decoy '${decoyId}' set to ${updated.active ? "Active" : "Inactive"}.`,
    };
  } catch {
    clearTimeout(timerId);
    return {
      ok: false,
      message: "Backend offline; decoy status cannot be toggled in demo mode.",
    };
  }
}
