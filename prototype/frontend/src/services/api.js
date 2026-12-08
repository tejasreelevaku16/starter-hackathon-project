import {
  SYNTHETIC_CREDENTIAL_JOURNEYS,
  SYNTHETIC_DASHBOARD_STATS,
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

/*
 * Helper around fetch() that handles:
 * 1. Request timeouts (so the UI never hangs if backend is offline)
 * 2. Non-2xx HTTP status errors
 * 3. Empty or invalid JSON responses
 * 4. Network failures (backend unavailable -> clean fallback to synthetic data)
 */
async function requestWithFallback(endpoint, fallbackData, resourceLabel) {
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
        error: `Backend returned HTTP ${response.status} for ${resourceLabel}. Showing synthetic sample data instead.`,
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
    const isEmptyArray = Array.isArray(parsed) && parsed.length === 0;

    return {
      data: parsed,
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
      error: `${reason} (${API_BASE_URL}). Displaying clearly labelled synthetic sample data.`,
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
      statusText: "Backend Offline (Synthetic Mode)",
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
    "security events"
  );
}

export function getIncidents() {
  return requestWithFallback(
    "/api/incidents",
    SYNTHETIC_INCIDENTS,
    "incidents"
  );
}

export function getCredentialJourneys() {
  return requestWithFallback(
    "/api/credential-journeys",
    SYNTHETIC_CREDENTIAL_JOURNEYS,
    "credential journeys"
  );
}

export function getEvidenceResults() {
  return requestWithFallback(
    "/api/evidence",
    SYNTHETIC_EVIDENCE_RECORDS,
    "evidence verification results"
  );
}
