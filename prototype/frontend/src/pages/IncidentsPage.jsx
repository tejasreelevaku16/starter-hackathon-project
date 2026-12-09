import React, { useEffect, useState } from "react";
import IncidentCard from "../components/IncidentCard.jsx";
import SeverityBadge from "../components/SeverityBadge.jsx";
import StatusBadge from "../components/StatusBadge.jsx";
import LoadingIndicator from "../components/LoadingIndicator.jsx";
import ErrorMessage from "../components/ErrorMessage.jsx";
import { getIncidents, updateIncidentStatus } from "../services/api.js";

const INCIDENT_STATUSES = [
  "New",
  "Under Investigation",
  "Escalated",
  "False Positive",
  "Closed",
];

function formatUtcTimestamp() {
  const iso = new Date().toISOString();
  return `${iso.slice(0, 10)} ${iso.slice(11, 19)} UTC`;
}

export default function IncidentsPage({ onSyntheticStatusChange }) {
  const [incidents, setIncidents] = useState([]);
  const [statusFilter, setStatusFilter] = useState("All");
  const [selectedIncidentId, setSelectedIncidentId] = useState(null);
  const [noteDraft, setNoteDraft] = useState("");
  const [updateFeedback, setUpdateFeedback] = useState(null);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState(null);
  const [isSynthetic, setIsSynthetic] = useState(false);

  async function loadIncidents() {
    setLoading(true);
    const result = await getIncidents();
    const list = (result.data || []).map((item) => ({
      ...item,
      notesHistory:
        Array.isArray(item.notesHistory) && item.notesHistory.length > 0
          ? item.notesHistory
          : item.analystNotes
          ? [
              {
                id: `${item.id}-initial`,
                timestamp: item.detectionTime || "Initial record",
                author: result.isSynthetic ? "SOC Analyst (Demo)" : "Backend Record",
                text: item.analystNotes,
              },
            ]
          : [],
    }));

    setIncidents(list);
    setSelectedIncidentId((prev) =>
      prev && list.some((i) => i.id === prev) ? prev : list[0]?.id || null
    );
    setIsSynthetic(Boolean(result.isSynthetic));
    onSyntheticStatusChange(Boolean(result.isSynthetic));
    setErrorMsg(result.error || null);
    setLoading(false);
  }

  useEffect(() => {
    loadIncidents();
  }, []);

  async function handleStatusChange(incidentId, nextStatus) {
    setUpdatingStatus(true);
    const apiResult = await updateIncidentStatus(incidentId, nextStatus);

    setIncidents((prevList) =>
      prevList.map((item) =>
        item.id === incidentId ? { ...item, status: nextStatus } : item
      )
    );

    setUpdateFeedback({
      type: apiResult.persistedToBackend ? "success" : "demo",
      text: `${incidentId} status set to "${nextStatus}". ${apiResult.message}`,
    });
    setUpdatingStatus(false);
  }

  function handleAddNote(e, incidentId) {
    e.preventDefault();
    const trimmed = noteDraft.trim();
    if (!trimmed) return;

    const newEntry = {
      id: `NOTE-${Date.now()}`,
      timestamp: formatUtcTimestamp(),
      author: isSynthetic ? "SOC Analyst (Demo Session)" : "SOC Analyst (Local Session)",
      text: trimmed,
    };

    setIncidents((prevList) =>
      prevList.map((item) =>
        item.id === incidentId
          ? {
              ...item,
              analystNotes: trimmed,
              notesHistory: [newEntry, ...(item.notesHistory || [])],
            }
          : item
      )
    );

    setNoteDraft("");
    setUpdateFeedback({
      type: "demo",
      text: `Analyst note added to ${incidentId} (stored in local demonstration session state).`,
    });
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
            <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
              <h2 className="card-title">Incident Management</h2>
              {isSynthetic && <span className="demo-tag">Demonstration Data</span>}
            </div>
            <p className="card-subtitle">
              Select an incident record to inspect correlated telemetry, update status, and record analyst notes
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

        {incidents.length === 0 ? (
          <div className="empty-state">
            <p style={{ margin: 0, color: "var(--text-secondary)" }}>
              No incidents have been created yet.
            </p>
          </div>
        ) : filteredIncidents.length === 0 ? (
          <div className="empty-state">
            <p style={{ margin: "0 0 10px", color: "var(--text-secondary)" }}>
              No incidents match the selected status filter ({statusFilter}).
            </p>
            <button
              type="button"
              className="btn btn-sm btn-primary"
              onClick={() => setStatusFilter("All")}
            >
              Show All Incidents
            </button>
          </div>
        ) : (
          <div className="incidents-grid">
            {filteredIncidents.map((incident) => (
              <IncidentCard
                key={incident.id}
                incident={incident}
                isSelected={incident.id === selectedIncidentId}
                isSynthetic={isSynthetic}
                onOpen={(item) => {
                  setSelectedIncidentId(item.id);
                  setUpdateFeedback(null);
                }}
              />
            ))}
          </div>
        )}
      </section>

      {selectedIncident && (
        <section className="card detail-panel" aria-label="Incident investigation details">
          <div className="card-header">
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                <h2 className="card-title">
                  <span className="mono">{selectedIncident.id}</span> —{" "}
                  {selectedIncident.title}
                </h2>
                {isSynthetic && <span className="demo-tag">Demonstration Data</span>}
              </div>
              <p className="card-subtitle">
                Detected at {selectedIncident.detectionTime}
              </p>
            </div>
            <div style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
              <SeverityBadge severity={selectedIncident.severity} />
              <StatusBadge status={selectedIncident.status} />
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setSelectedIncidentId(null)}
              >
                Close Panel
              </button>
            </div>
          </div>

          {updateFeedback && (
            <div
              className={`notice-box ${
                updateFeedback.type === "success" ? "" : "warning"
              }`}
              style={{ marginBottom: "14px" }}
              role="status"
            >
              {updateFeedback.text}
            </div>
          )}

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
                {(selectedIncident.relatedEventIds || []).length > 0
                  ? selectedIncident.relatedEventIds.join(", ")
                  : "None linked"}
              </div>
            </div>
            <div className="detail-field">
              <div className="detail-label">Update Incident Status</div>
              <select
                className="select"
                style={{ width: "100%", marginTop: "4px" }}
                value={selectedIncident.status}
                disabled={updatingStatus}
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

          <div className="detail-field" style={{ marginBottom: "14px" }}>
            <div className="detail-label">Incident Summary</div>
            <div className="detail-value">{selectedIncident.summary}</div>
          </div>

          <div className="detail-field">
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: "8px",
                marginBottom: "8px",
                flexWrap: "wrap",
              }}
            >
              <div className="detail-label" style={{ marginBottom: 0 }}>
                Analyst Investigation Notes
              </div>
              {isSynthetic && (
                <span className="demo-tag">Local Demonstration State</span>
              )}
            </div>

            <form
              className="notes-form"
              onSubmit={(e) => handleAddNote(e, selectedIncident.id)}
            >
              <textarea
                className="textarea"
                rows={3}
                placeholder="Add investigation findings, verification steps, or triage rationale..."
                value={noteDraft}
                onChange={(e) => setNoteDraft(e.target.value)}
                aria-label="Add analyst note"
              />
              <div style={{ display: "flex", justifyContent: "flex-end" }}>
                <button
                  type="submit"
                  className="btn btn-sm btn-primary"
                  disabled={!noteDraft.trim()}
                >
                  Add Analyst Note
                </button>
              </div>
            </form>

            <div className="notes-list">
              {(selectedIncident.notesHistory || []).length === 0 ? (
                <p style={{ margin: 0, color: "var(--text-muted)", fontSize: "12.5px" }}>
                  No analyst notes recorded for this incident yet.
                </p>
              ) : (
                selectedIncident.notesHistory.map((note) => (
                  <div key={note.id} className="note-entry">
                    <div className="note-entry-meta">
                      <span>{note.author}</span>
                      <span className="mono">{note.timestamp}</span>
                    </div>
                    <div className="note-entry-text">{note.text}</div>
                  </div>
                ))
              )}
            </div>
          </div>
        </section>
      )}
    </>
  );
}
