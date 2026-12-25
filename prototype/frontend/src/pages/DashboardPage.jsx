import React, { useEffect, useState } from "react";
import SummaryCard from "../components/SummaryCard.jsx";
import SeverityBadge from "../components/SeverityBadge.jsx";
import StatusBadge from "../components/StatusBadge.jsx";
import LoadingIndicator from "../components/LoadingIndicator.jsx";
import ErrorMessage from "../components/ErrorMessage.jsx";
import {
  IconDeception,
  IconEvents,
  IconEvidence,
  IconIncidents,
  IconJourney,
  IconLock,
} from "../components/Icons.jsx";
import {
  formatUtcTimestamp,
  getDashboardStats,
  getEvents,
  getIncidents,
} from "../services/api.js";

function severityDotClass(severity) {
  const s = (severity || "").toLowerCase();
  if (s === "critical") return "critical";
  if (s === "high") return "high";
  if (s === "medium") return "medium";
  return "";
}

export default function DashboardPage({
  onNavigate,
  onSelectEventForDetail,
  onSyntheticStatusChange,
}) {
  const [stats, setStats] = useState(null);
  const [recentEvents, setRecentEvents] = useState([]);
  const [recentIncidents, setRecentIncidents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState(null);
  const [isSynthetic, setIsSynthetic] = useState(false);

  async function loadDashboard() {
    setLoading(true);
    const [statsResult, eventsResult, incidentsResult] = await Promise.all([
      getDashboardStats(),
      getEvents(),
      getIncidents(),
    ]);

    setStats(statsResult.data);
    setRecentEvents((eventsResult.data || []).slice(0, 6));
    setRecentIncidents((incidentsResult.data || []).slice(0, 4));

    const syntheticFlag =
      statsResult.isSynthetic ||
      eventsResult.isSynthetic ||
      incidentsResult.isSynthetic;
    setIsSynthetic(syntheticFlag);
    onSyntheticStatusChange(syntheticFlag);

    setErrorMsg(
      statsResult.error || eventsResult.error || incidentsResult.error || null
    );
    setLoading(false);
  }

  useEffect(() => {
    loadDashboard();
  }, []);

  if (loading) {
    return <LoadingIndicator message="Loading operational overview..." />;
  }

  const breakdown = stats?.activityBreakdown || [];
  const maxCount = Math.max(...breakdown.map((item) => item.count), 1);
  const integrityText = stats?.evidenceIntegrityStatus ?? "Unavailable";
  const integrityHealthy =
    integrityText.toLowerCase().includes("verified") ||
    integrityText.toLowerCase().includes("no events");

  return (
    <>
      {errorMsg && (
        <ErrorMessage
          message={errorMsg}
          onRetry={loadDashboard}
          variant="warning"
        />
      )}

      <section className="ops-hero" aria-label="Operational status banner">
        <div>
          <div className="ops-hero-eyebrow">
            <IconLock size={12} />
            <span>
              {isSynthetic
                ? "Offline Demonstration Mode"
                : "Live Local Deception Telemetry"}
            </span>
          </div>
          <h2 className="ops-hero-title">
            Turn stolen credentials into evidence, not breaches.
          </h2>
          <p className="ops-hero-subtitle">
            Deterministic rule-based detection across{" "}
            {stats?.activeDecoys ?? "synthetic"} active deception assets with
            tamper-evident SHA-256 hash chaining.
          </p>
        </div>

        <div className="ops-hero-actions">
          <button
            type="button"
            className="btn btn-sm btn-primary"
            onClick={() => onNavigate("incidents")}
          >
            <IconIncidents size={13} />
            <span>Investigate Incidents</span>
          </button>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => onNavigate("journeys")}
          >
            <IconJourney size={13} />
            <span>View Journeys</span>
          </button>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => onNavigate("evidence")}
          >
            <IconEvidence size={13} />
            <span>Evidence Vault</span>
          </button>
        </div>
      </section>

      <section className="summary-grid" aria-label="Security KPI Summary">
        <SummaryCard
          label="Total Security Events"
          value={stats?.totalEvents ?? 0}
          note="All logged synthetic deception events"
          accent="cyan"
          icon={<IconEvents size={16} />}
        />
        <SummaryCard
          label="Active Incidents"
          value={stats?.activeIncidents ?? 0}
          note="New, Under Investigation, or Escalated"
          accent="high"
          icon={<IconIncidents size={16} />}
        />
        <SummaryCard
          label="Triggered Credentials"
          value={stats?.triggeredDecoyCredentials ?? 0}
          note="Distinct synthetic credentials observed"
          accent="critical"
          icon={<IconDeception size={16} />}
        />
        <SummaryCard
          label="Evidence Integrity"
          value={integrityText}
          note={
            integrityHealthy
              ? "Hash-chain links verified by backend"
              : "Review Evidence Vault immediately"
          }
          accent={integrityHealthy ? "green" : "critical"}
          icon={<IconEvidence size={16} />}
          compact
        />
      </section>

      <div className="dashboard-split-grid">
        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Security Activity Timeline</h2>
              <p className="card-subtitle">
                Chronological stream of latest rule-evaluated telemetry
              </p>
            </div>
            <button
              type="button"
              className="btn btn-sm btn-primary"
              onClick={() => onNavigate("events")}
            >
              All Events
            </button>
          </div>

          {recentEvents.length === 0 ? (
            <div className="empty-state">
              <p style={{ color: "var(--text-secondary)", margin: 0 }}>
                No security events have been recorded yet. Interact with a
                registered decoy to generate telemetry.
              </p>
            </div>
          ) : (
            <div className="activity-timeline" role="list">
              {recentEvents.map((ev, idx) => (
                <button
                  key={ev.id}
                  type="button"
                  className="timeline-item"
                  onClick={() =>
                    onSelectEventForDetail
                      ? onSelectEventForDetail(ev.id)
                      : onNavigate("events")
                  }
                >
                  <div className="timeline-rail" aria-hidden="true">
                    <span
                      className={`timeline-dot ${severityDotClass(ev.severity)}`}
                    />
                    {idx < recentEvents.length - 1 && (
                      <span className="timeline-line" />
                    )}
                  </div>

                  <div className="timeline-body">
                    <div className="timeline-title-row">
                      <span className="timeline-title">{ev.type}</span>
                      <SeverityBadge severity={ev.severity} />
                      {ev.ruleId && (
                        <span className="rule-pill">{ev.ruleId}</span>
                      )}
                    </div>
                    <div className="timeline-meta">
                      <span className="mono">{ev.id}</span>
                      <span>•</span>
                      <span className="mono">{ev.targetResource}</span>
                      {ev.actorLabel && (
                        <>
                          <span>•</span>
                          <span>Actor: {ev.actorLabel}</span>
                        </>
                      )}
                    </div>
                  </div>

                  <div
                    className="mono"
                    style={{
                      color: "var(--text-muted)",
                      fontSize: "11px",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {formatUtcTimestamp(ev.timestamp)}
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>

        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          <section className="card">
            <div className="card-header">
              <div>
                <h2 className="card-title">Telemetry by Resource Type</h2>
                <p className="card-subtitle">
                  Live distribution computed from backend event records
                </p>
              </div>
            </div>

            {breakdown.length === 0 ? (
              <p style={{ color: "var(--text-muted)", margin: 0, fontSize: "12.5px" }}>
                No activity distribution available yet.
              </p>
            ) : (
              <div className="bar-list">
                {breakdown.map((item) => {
                  const widthPct = Math.max(
                    Math.round((item.count / maxCount) * 100),
                    6
                  );
                  return (
                    <div key={item.label}>
                      <div className="bar-row-top">
                        <span>{item.label}</span>
                        <span className="mono">{item.count}</span>
                      </div>
                      <div className="bar-track">
                        <div
                          className={`bar-fill ${
                            item.tone === "green" ? "green" : ""
                          }`}
                          style={{ width: `${widthPct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <section className="card">
            <div className="card-header">
              <div>
                <h2 className="card-title">Incident Snapshot</h2>
                <p className="card-subtitle">
                  Latest rule-generated cases requiring analyst triage
                </p>
              </div>
              <button
                type="button"
                className="btn btn-sm btn-ghost"
                onClick={() => onNavigate("incidents")}
              >
                Open Queue
              </button>
            </div>

            {recentIncidents.length === 0 ? (
              <p style={{ color: "var(--text-muted)", margin: 0, fontSize: "12.5px" }}>
                No incidents open.
              </p>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                {recentIncidents.map((inc) => (
                  <button
                    key={inc.id}
                    type="button"
                    className="incident-card"
                    style={{ padding: "11px 13px", gap: "6px" }}
                    onClick={() => onNavigate("incidents")}
                  >
                    <div className="incident-card-top">
                      <span
                        className="mono"
                        style={{ color: "var(--accent-blue)" }}
                      >
                        INC-{inc.id}
                      </span>
                      <div style={{ display: "flex", gap: "6px" }}>
                        <SeverityBadge severity={inc.severity} />
                        <StatusBadge status={inc.status} />
                      </div>
                    </div>
                    <div
                      style={{
                        fontSize: "12.5px",
                        fontWeight: 500,
                        color: "var(--text-primary)",
                      }}
                    >
                      {inc.title}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </>
  );
}
