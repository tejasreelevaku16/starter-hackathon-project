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

const REQUEST_TIMEOUT_MS = 3500;

export function getApiConfig() {
  return {
    baseUrl: API_BASE_URL,
    timeoutMs: REQUEST_TIMEOUT_MS,
  };
}

function normalizeEventRecord(item) {
  if (!item || typeof item !== "object") {
    return item;
  }

  if ("type" in item && "targetResource" in item) {
    return item;
  }

  return {
    id: String(item.id),
    rawId: item.id,
    type: item.event_type || "Unknown",
    sourceIp: item.actor_label || "Not provided by backend",
    targetResource: item.resource_id || "Unknown resource",
    resourceType: item.resource_type || "Unknown",
    timestamp: item.occurred_at || "Unknown timestamp",
    severity: item.severity || "Low",
    status: "Logged",
    ruleMatched: item.detection_reason || "Not provided",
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
    return item;
  }

  return {
    id: String(item.id),
    rawId: item.id,
    title: item.title || "Untitled Incident",
    severity: item.severity || "Medium",
    detectionTime: item.created_at || "Unknown timestamp",
    status: item.status || "New",
    relatedEventIds: item.event_id != null ? [String(item.event_id)] : [],
    decoyCredentialId: "Not provided by backend",
    summary: item.summary || "No summary returned by backend.",
    analystNotes: "No analyst notes stored on backend.",
    notesHistory: [],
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

/*
 * Helper around fetch() that handles:
 * 1. Request timeouts (so the UI never hangs if backend is offline)
 * 2. Non-2xx HTTP status errors
 * 3. Empty or invalid JSON responses
 * 4. Network failures (backend unavailable -> clean fallback to demonstration data)
 */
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
        statusText: `Backend responded with HTTP ${response.status}`,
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
      statusText: "Backend Offline (Demo Mode)",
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

export function getIncidents() {
  return requestWithFallback(
    "/api/incidents",
    SYNTHETIC_INCIDENTS,
    "incidents",
    (list) => (Array.isArray(list) ? list.map(normalizeIncidentRecord) : [])
  );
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
      return {
        persistedToBackend: false,
        isSynthetic: true,
        status: nextStatus,
        message: `Backend endpoint returned HTTP ${response.status}; update applied in local demonstration state only.`,
      };
    }

    const updated = await response.json();
    return {
      persistedToBackend: true,
      isSynthetic: false,
      data: normalizeIncidentRecord(updated),
      status: updated.status || nextStatus,
      message: "Incident status persisted to backend.",
    };
  } catch {
    clearTimeout(timerId);
    return {
      persistedToBackend: false,
      isSynthetic: true,
      status: nextStatus,
      message:
        "Backend update endpoint is unavailable; status update applied in local demonstration state only.",
    };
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
