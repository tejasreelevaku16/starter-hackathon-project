import React, { useEffect, useState } from "react";
import SummaryCard from "../components/SummaryCard.jsx";
import EventsTable from "../components/EventsTable.jsx";
import LoadingIndicator from "../components/LoadingIndicator.jsx";
import ErrorMessage from "../components/ErrorMessage.jsx";
import { getDashboardStats, getEvents } from "../services/api.js";

export default function DashboardPage({
  onNavigate,
  onSelectEventForDetail,
  onSyntheticStatusChange,
}) {
  const [stats, setStats] = useState(null);
  const [recentEvents, setRecentEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState(null);
  const [isSynthetic, setIsSynthetic] = useState(false);

  async function loadDashboard() {
    setLoading(true);
    const [statsResult, eventsResult] = await Promise.all([
      getDashboardStats(),
      getEvents(),
    ]);

    setStats(statsResult.data);
    setRecentEvents((eventsResult.data || []).slice(0, 4));

    const syntheticFlag = statsResult.isSynthetic || eventsResult.isSynthetic;
    setIsSynthetic(syntheticFlag);
    onSyntheticStatusChange(syntheticFlag);

    setErrorMsg(statsResult.error || eventsResult.error || null);
    setLoading(false);
  }

  useEffect(() => {
    loadDashboard();
  }, []);

  if (loading) {
    return <LoadingIndicator message="Loading SOC dashboard overview..." />;
  }

  const breakdown = stats?.activityBreakdown || [];
  const maxCount = Math.max(...breakdown.map((item) => item.count), 1);

  return (
    <>
      {errorMsg && (
        <ErrorMessage
          message={errorMsg}
          onRetry={loadDashboard}
          variant="warning"
        />
      )}

      {isSynthetic && (
        <div className="notice-box warning">
          <strong>Synthetic Sample Data Active:</strong> Metrics and activity
          logs shown below are synthetic demonstration data until the local
          backend API is running.
        </div>
      )}

      <section className="summary-grid" aria-label="Security KPI Summary">
        <SummaryCard
          label="Total Security Events"
          value={stats?.totalEvents ?? 0}
          note="Logged across canary files & decoy endpoints"
          accent="cyan"
        />
        <SummaryCard
          label="Active Incidents"
          value={stats?.activeIncidents ?? 0}
          note="New, Investigating, or Escalated"
          accent="high"
        />
        <SummaryCard
          label="Triggered Decoy Credentials"
          value={stats?.triggeredDecoyCredentials ?? 0}
          note="Synthetic tokens observed in requests"
          accent="critical"
        />
        <SummaryCard
          label="Evidence Integrity Status"
          value={stats?.evidenceIntegrityStatus ?? "Unavailable"}
          note="Reported by backend hash-chain check"
          accent="green"
        />
      </section>

      <div className="two-col-grid">
        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Recent Suspicious Activities</h2>
              <p className="card-subtitle">
                Latest rule-based detections from synthetic deception assets
              </p>
            </div>
            <button
              type="button"
              className="btn btn-sm btn-primary"
              onClick={() => onNavigate("events")}
            >
              View All Events
            </button>
          </div>

          <EventsTable
            events={recentEvents}
            compact
            onSelectEvent={(eventItem) => {
              if (onSelectEventForDetail) {
                onSelectEventForDetail(eventItem.id);
              } else {
                onNavigate("events");
              }
            }}
          />
        </section>

        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Security Activity Summary</h2>
              <p className="card-subtitle">
                Rule-matched event distribution by deception category
              </p>
            </div>
          </div>

          {breakdown.length === 0 ? (
            <p style={{ color: "var(--text-secondary)", margin: 0 }}>
              No activity summary records returned.
            </p>
          ) : (
            <div className="bar-list">
              {breakdown.map((item) => {
                const widthPct = Math.round((item.count / maxCount) * 100);
                return (
                  <div key={item.label}>
                    <div className="bar-row-top">
                      <span>{item.label}</span>
                      <span className="mono">{item.count} events</span>
                    </div>
                    <div className="bar-track">
                      <div
                        className={`bar-fill ${item.tone === "green" ? "green" : ""}`}
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </>
  );
}
