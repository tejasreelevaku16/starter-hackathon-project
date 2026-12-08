import React, { useEffect, useState } from "react";
import IncidentCard from "../components/IncidentCard.jsx";
import SeverityBadge from "../components/SeverityBadge.jsx";
import StatusBadge from "../components/StatusBadge.jsx";
import LoadingIndicator from "../components/LoadingIndicator.jsx";
import ErrorMessage from "../components/ErrorMessage.jsx";
import { getIncidents } from "../services/api.js";

const INCIDENT_STATUSES = [
  "New",
  "Under Investigation",
  "Escalated",
  "False Positive",
  "Closed",
];

export default function IncidentsPage({ onSyntheticStatusChange }) {
  const [incidents, setIncidents] = useState([]);
  const [statusFilter, setStatusFilter] = useState("All");
  const [selectedIncidentId, setSelectedIncidentId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState(null);
  const [isSynthetic, setIsSynthetic] = useState(false);

  async function loadIncidents() {
    setLoading(true);
    const result = await getIncidents();
    const list = result.data || [];
    setIncidents(list);
    setSelectedIncidentId(list[0]?.id || null);
    setIsSynthetic(result.isSynthetic);
    onSyntheticStatusChange(result.isSynthetic);
    setErrorMsg(result.error || null);
    setLoading(false);
  }

  useEffect(() => {
    loadIncidents();
  }, []);

  function handleStatusChange(incidentId, nextStatus) {
    setIncidents((prevList) =>
      prevList.map((item) =>
        item.id === incidentId ? { ...item, status: nextStatus } : item
      )
    );
  }

  const filteredIncidents = incidents.filter(
    (item) => statusFilter === "All" || item.status === statusFilter
  );

  const selectedIncident =
    incidents.find((item) => item.id === selectedIncidentId) || null;

  if (loading) {
    return <LoadingIndicator message="Loading incidents..." />;
  }

  return (
    <>
      {errorMsg && (
        <ErrorMessage
          message={errorMsg}
          onRetry={loadIncidents}
          variant="warning"
        />
      )}

      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Incident Management</h2>
            <p className="card-subtitle">
              Open an incident to inspect correlated events and update triage status
            </p>
          </div>

          <select
            className="select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter incidents by status"
          >
            <option value="All">Status: All</option>
            {INCIDENT_STATUSES.map((statusName) => (
              <option key={statusName} value={statusName}>
                {statusName}
              </option>
            ))}
          </select>
        </div>

        {filteredIncidents.length === 0 ? (
          <p style={{ color: "var(--text-secondary)", margin: 0 }}>
            No incidents match the selected status filter.
          </p>
        ) : (
          <div className="incidents-grid">
            {filteredIncidents.map((incident) => (
              <IncidentCard
                key={incident.id}
                incident={incident}
                isSelected={incident.id === selectedIncidentId}
                onOpen={(item) => setSelectedIncidentId(item.id)}
              />
            ))}
          </div>
        )}
      </section>

      {selectedIncident && (
        <section className="card" aria-label="Incident investigation details">
          <div className="card-header">
            <div>
              <h2 className="card-title">
                <span className="mono">{selectedIncident.id}</span> —{" "}
                {selectedIncident.title}
              </h2>
              <p className="card-subtitle">
                Detected at {selectedIncident.detectionTime}
              </p>
            </div>
            <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
              <SeverityBadge severity={selectedIncident.severity} />
              <StatusBadge status={selectedIncident.status} />
            </div>
          </div>

          <div className="detail-grid" style={{ marginBottom: "14px" }}>
            <div className="detail-field">
              <div className="detail-label">Decoy Credential</div>
              <div className="detail-value mono">
                {selectedIncident.decoyCredentialId}
              </div>
            </div>
            <div className="detail-field">
              <div className="detail-label">Related Event IDs</div>
              <div className="detail-value mono">
                {(selectedIncident.relatedEventIds || []).join(", ")}
              </div>
            </div>
            <div className="detail-field">
              <div className="detail-label">Update Incident Status</div>
              <select
                className="select"
                style={{ width: "100%", marginTop: "4px" }}
                value={selectedIncident.status}
                onChange={(e) =>
                  handleStatusChange(selectedIncident.id, e.target.value)
                }
                aria-label="Update selected incident status"
              >
                {INCIDENT_STATUSES.map((statusOption) => (
                  <option key={statusOption} value={statusOption}>
                    {statusOption}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {isSynthetic && (
            <div className="notice-box" style={{ marginBottom: "12px" }}>
              Status changes currently update local browser state only because
              the backend API is offline (synthetic sample data mode).
            </div>
          )}

          <div className="detail-field" style={{ marginBottom: "12px" }}>
            <div className="detail-label">Incident Summary</div>
            <div className="detail-value">{selectedIncident.summary}</div>
          </div>

          <div className="detail-field">
            <div className="detail-label">Analyst Investigation Notes</div>
            <div className="detail-value">{selectedIncident.analystNotes}</div>
          </div>
        </section>
      )}
    </>
  );
}
