import React, { useEffect, useState } from "react";
import IncidentCard from "../components/IncidentCard.jsx";
import SeverityBadge from "../components/SeverityBadge.jsx";
import StatusBadge from "../components/StatusBadge.jsx";
import LoadingIndicator from "../components/LoadingIndicator.jsx";
import ErrorMessage from "../components/ErrorMessage.jsx";
import { IconDownload, IconLock, IconRefresh } from "../components/Icons.jsx";
import {
  addIncidentNote,
  exportIncidentReport,
  formatUtcTimestamp,
  getIncidentDetail,
  getIncidents,
  triggerContainmentAction,
  updateIncidentStatus,
} from "../services/api.js";

const INCIDENT_STATUSES = [
  "New",
  "Under Investigation",
  "Escalated",
  "False Positive",
  "Closed",
];

const CONTAINMENT_OPTIONS = [
  { value: "flag_synthetic_session", label: "Flag Synthetic Session Label" },
  { value: "document_triage_hold", label: "Document Triage Hold" },
  { value: "quarantine_demo_resource", label: "Quarantine Demo Resource (Simulated)" },
  { value: "deactivate_synthetic_decoy", label: "Deactivate Synthetic Decoy" },
];

function downloadJson(filename, data) {
  const blob = new Blob([JSON.stringify(data, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export default function IncidentsPage({ onSyntheticStatusChange }) {
  const [incidents, setIncidents] = useState([]);
  const [statusFilter, setStatusFilter] = useState("All");
  const [selectedIncidentId, setSelectedIncidentId] = useState(null);
  const [selectedDetail, setSelectedDetail] = useState(null);
  const [noteDraft, setNoteDraft] = useState("");
  const [containmentType, setContainmentType] = useState("flag_synthetic_session");
  const [containmentTarget, setContainmentTarget] = useState("");
  const [updateFeedback, setUpdateFeedback] = useState(null);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [savingNote, setSavingNote] = useState(false);
  const [runningContainment, setRunningContainment] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState(null);
  const [isSynthetic, setIsSynthetic] = useState(false);

  async function hydrateDetail(incidentId, fallbackObj = null) {
    if (!incidentId) {
      setSelectedDetail(null);
      return;
    }
    const res = await getIncidentDetail(incidentId);
    if (res.ok && res.data) {
      setSelectedDetail(res.data);
      setContainmentTarget(
        res.data.decoyCredentialId && res.data.decoyCredentialId !== "None linked"
          ? res.data.decoyCredentialId
          : ""
      );
    } else if (fallbackObj) {
      setSelectedDetail(fallbackObj);
    }
  }

  async function loadIncidents() {
    setLoading(true);
    const result = await getIncidents();
    const list = result.data || [];
    setIncidents(list);
    const synth = Boolean(result.isSynthetic);
    setIsSynthetic(synth);
    onSyntheticStatusChange(synth);
    setErrorMsg(result.error || null);

    const nextId =
      selectedIncidentId && list.some((i) => i.id === selectedIncidentId)
        ? selectedIncidentId
        : list[0]?.id || null;
    setSelectedIncidentId(nextId);

    const fallback = list.find((i) => i.id === nextId) || null;
    if (!synth && nextId) {
      await hydrateDetail(nextId, fallback);
    } else {
      setSelectedDetail(fallback);
    }
    setLoading(false);
  }

  useEffect(() => {
    loadIncidents();
  }, []);

  async function handleOpenIncident(item) {
    setSelectedIncidentId(item.id);
    setUpdateFeedback(null);
    if (!isSynthetic) {
      setSelectedDetail(item);
      await hydrateDetail(item.id, item);
    } else {
      setSelectedDetail(item);
    }
  }

  async function handleStatusChange(incidentId, nextStatus) {
    setUpdatingStatus(true);
    const apiResult = await updateIncidentStatus(incidentId, nextStatus);

    if (apiResult.persistedToBackend && apiResult.data) {
      setIncidents((prevList) =>
        prevList.map((item) =>
          item.id === incidentId ? { ...item, ...apiResult.data } : item
        )
      );
      setSelectedDetail(apiResult.data);
      setUpdateFeedback({
        type: "success",
        text: `Incident status updated to "${nextStatus}". ${apiResult.message}`,
      });
    } else if (!apiResult.backendAvailable) {
      setIncidents((prevList) =>
        prevList.map((item) =>
          item.id === incidentId ? { ...item, status: nextStatus } : item
        )
      );
      setSelectedDetail((prev) =>
        prev && prev.id === incidentId ? { ...prev, status: nextStatus } : prev
      );
      setUpdateFeedback({
        type: "warning",
        text: apiResult.message,
      });
    } else {
      // Backend is reachable and rejected the update — do NOT silently fake success.
      setUpdateFeedback({
        type: "error",
        text: apiResult.message,
      });
    }
    setUpdatingStatus(false);
  }

  async function handleAddNote(e, incidentId) {
    e.preventDefault();
    const trimmed = noteDraft.trim();
    if (!trimmed) return;
    setSavingNote(true);

    if (!isSynthetic) {
      const res = await addIncidentNote(incidentId, trimmed, "SOC Analyst");
      if (res.persistedToBackend && res.data) {
        setNoteDraft("");
        await hydrateDetail(incidentId, selectedDetail);
        setUpdateFeedback({ type: "success", text: res.message });
      } else {
        setUpdateFeedback({ type: "warning", text: res.message });
      }
      setSavingNote(false);
      return;
    }

    const newEntry = {
      id: `NOTE-${Date.now()}`,
      timestamp: formatUtcTimestamp(new Date().toISOString()),
      author: "SOC Analyst (Demo Session)",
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
    setSelectedDetail((prev) =>
      prev && prev.id === incidentId
        ? {
            ...prev,
            analystNotes: trimmed,
            notesHistory: [newEntry, ...(prev.notesHistory || [])],
          }
        : prev
    );
    setNoteDraft("");
    setUpdateFeedback({
      type: "warning",
      text: "Note added to local demonstration session state only.",
    });
    setSavingNote(false);
  }

  async function handleContainment(e, incidentId) {
    e.preventDefault();
    setRunningContainment(true);
    const res = await triggerContainmentAction(
      incidentId,
      containmentType,
      containmentTarget || null
    );
    if (res.ok) {
      await hydrateDetail(incidentId, selectedDetail);
      setUpdateFeedback({ type: "success", text: res.message });
    } else {
      setUpdateFeedback({ type: "warning", text: res.message });
    }
    setRunningContainment(false);
  }

  async function handleExport(incidentId) {
    setExporting(true);
    const res = await exportIncidentReport(incidentId);
    if (res.ok && res.data) {
      downloadJson(`trust-labyrinth-incident-${incidentId}.json`, res.data);
      setUpdateFeedback({
        type: "success",
        text: `Downloaded trust-labyrinth-incident-${incidentId}.json.`,
      });
    } else {
      setUpdateFeedback({ type: "warning", text: res.message });
    }
    setExporting(false);
  }

  const filteredIncidents = incidents.filter(
    (item) => statusFilter === "All" || item.status === statusFilter
  );

  const activeIncident =
    selectedDetail && selectedDetail.id === selectedIncidentId
      ? selectedDetail
      : incidents.find((item) => item.id === selectedIncidentId) || null;

  if (loading) {
    return <LoadingIndicator message="Loading incident investigation queue..." />;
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

      <section className="card" style={{ padding: "14px 18px" }}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "12px",
            flexWrap: "wrap",
          }}
        >
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
              <h2 className="card-title">Incident Triage &amp; Response</h2>
              {isSynthetic && <span className="demo-tag">Demonstration Data</span>}
            </div>
            <p className="card-subtitle">
              {filteredIncidents.length} of {incidents.length} incident(s) shown • lifecycle updates &amp; simulated containment
            </p>
          </div>
          <div style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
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
            <button type="button" className="btn btn-sm btn-ghost" onClick={loadIncidents}>
              <IconRefresh size={12} />
              <span>Refresh</span>
            </button>
          </div>
        </div>
      </section>

      {incidents.length === 0 ? (
        <section className="card">
          <div className="empty-state">
            <p style={{ margin: 0, color: "var(--text-secondary)" }}>
              No incidents have been generated yet.
            </p>
          </div>
        </section>
      ) : filteredIncidents.length === 0 ? (
        <section className="card">
          <div className="empty-state">
            <p style={{ margin: "0 0 10px", color: "var(--text-secondary)" }}>
              No incidents match status "{statusFilter}".
            </p>
            <button
              type="button"
              className="btn btn-sm btn-primary"
              onClick={() => setStatusFilter("All")}
            >
              Show All Incidents
            </button>
          </div>
        </section>
      ) : (
        <div className="incidents-workspace">
          <aside className="incidents-queue" aria-label="Incident queue">
            {filteredIncidents.map((incident) => (
              <IncidentCard
                key={incident.id}
                incident={incident}
                isSelected={incident.id === selectedIncidentId}
                isSynthetic={isSynthetic}
                onOpen={handleOpenIncident}
              />
            ))}
          </aside>

          {activeIncident ? (
            <section
              className="card detail-panel"
              aria-label="Incident investigation workspace"
            >
              <div className="card-header">
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                    <h2 className="card-title">
                      <span className="mono" style={{ color: "var(--accent-blue)" }}>
                        {String(activeIncident.id).startsWith("INC-")
                          ? activeIncident.id
                          : `INC-${activeIncident.id}`}
                      </span>
                      <span>— {activeIncident.title}</span>
                    </h2>
                    {activeIncident.ruleId && (
                      <span className="rule-pill">{activeIncident.ruleId}</span>
                    )}
                  </div>
                  <p className="card-subtitle">
                    Detected {formatUtcTimestamp(activeIncident.detectionTime)}
                  </p>
                </div>

                <div style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
                  <SeverityBadge severity={activeIncident.severity} />
                  <StatusBadge status={activeIncident.status} />
                  {!isSynthetic && (
                    <button
                      type="button"
                      className="btn btn-sm btn-primary"
                      disabled={exporting}
                      onClick={() => handleExport(activeIncident.id)}
                    >
                      <IconDownload size={12} />
                      <span>{exporting ? "Exporting..." : "Export JSON"}</span>
                    </button>
                  )}
                </div>
              </div>

              {updateFeedback && (
                <div
                  className={`notice-box ${updateFeedback.type}`}
                  style={{ marginBottom: "12px" }}
                  role="status"
                >
                  {updateFeedback.text}
                </div>
              )}

              <div className="detail-grid" style={{ marginBottom: "12px" }}>
                <div className="detail-field">
                  <div className="detail-label">Lifecycle Status</div>
                  <select
                    className="select"
                    style={{ width: "100%", marginTop: "2px" }}
                    value={activeIncident.status}
                    disabled={updatingStatus}
                    onChange={(e) =>
                      handleStatusChange(activeIncident.id, e.target.value)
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

                <div className="detail-field">
                  <div className="detail-label">Event Type</div>
                  <div className="detail-value mono">
                    {activeIncident.eventType ||
                      activeIncident.timeline?.[0]?.type ||
                      "Not provided"}
                  </div>
                </div>

                <div className="detail-field">
                  <div className="detail-label">Decoy Resource</div>
                  <div className="detail-value">
                    <div style={{ fontWeight: 500 }}>
                      {activeIncident.resourceName || "Synthetic decoy resource"}
                    </div>
                    {(activeIncident.resourceId ||
                      activeIncident.timeline?.[0]?.targetResource) && (
                      <div className="mono" style={{ fontSize: "11px", color: "var(--text-muted)", marginTop: "2px" }}>
                        {activeIncident.resourceId ||
                          activeIncident.timeline?.[0]?.targetResource}
                      </div>
                    )}
                  </div>
                </div>

                <div className="detail-field">
                  <div className="detail-label">Actor / Session Label</div>
                  <div className="detail-value mono">
                    {activeIncident.actorLabel ||
                      activeIncident.timeline?.[0]?.actorLabel ||
                      "Not provided"}
                  </div>
                </div>

                <div className="detail-field">
                  <div className="detail-label">Related Evidence</div>
                  <div className="detail-value mono">
                    {activeIncident.evidenceId ||
                      (activeIncident.relatedEventIds?.[0]
                        ? `EVD-${String(activeIncident.relatedEventIds[0]).replace(/^EVT-/, "")}`
                        : "None")}
                    {activeIncident.evidenceVerification && (
                      <div
                        style={{
                          fontSize: "11px",
                          color: activeIncident.evidenceVerification.valid
                            ? "var(--accent-emerald)"
                            : "var(--color-critical)",
                          marginTop: "2px",
                        }}
                      >
                        {activeIncident.evidenceVerification.valid
                          ? "Hash chain verified"
                          : "Chain mismatch detected"}
                      </div>
                    )}
                  </div>
                </div>

                <div className="detail-field">
                  <div className="detail-label">Decoy Credential</div>
                  <div className="detail-value mono">
                    {activeIncident.decoyCredentialId || "None linked"}
                  </div>
                </div>

                <div className="detail-field">
                  <div className="detail-label">Related Events / Incidents</div>
                  <div className="detail-value mono">
                    {(activeIncident.relatedEventIds || []).join(", ") || "None"}
                    {activeIncident.relatedIncidentIds?.length > 1 && (
                      <div style={{ fontSize: "11px", color: "var(--text-muted)", marginTop: "2px" }}>
                        Related: {activeIncident.relatedIncidentIds.join(", ")}
                      </div>
                    )}
                  </div>
                </div>

                {activeIncident.confidence !== null &&
                  activeIncident.confidence !== undefined && (
                    <div className="detail-field">
                      <div className="detail-label">Detection Confidence</div>
                      <div className="detail-value">
                        <span className="mono">
                          {Math.round(activeIncident.confidence * 100)}%
                        </span>
                        <div className="confidence-meter">
                          <div className="confidence-track">
                            <div
                              className="confidence-fill"
                              style={{
                                width: `${Math.round(
                                  activeIncident.confidence * 100
                                )}%`,
                              }}
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
              </div>

              <div className="detail-field">
                <div className="detail-label">Summary</div>
                <div className="detail-value">{activeIncident.summary}</div>
              </div>

              {/* Chronological Incident Timeline */}
              {Array.isArray(activeIncident.timeline) &&
                activeIncident.timeline.length > 0 && (
                  <div className="sub-section">
                    <h3 className="sub-section-title">
                      <span>Incident Event Timeline</span>
                      {activeIncident.evidenceVerification && (
                        <span
                          className={`badge ${
                            activeIncident.evidenceVerification.valid
                              ? "status-verified"
                              : "status-failed"
                          }`}
                        >
                          {activeIncident.evidenceVerification.valid
                            ? "Chain Verified"
                            : "Chain Mismatch"}
                        </span>
                      )}
                    </h3>
                    <div className="activity-timeline">
                      {activeIncident.timeline.map((ev, idx) => (
                        <div
                          key={ev.id}
                          className="timeline-item"
                          style={{ cursor: "default" }}
                        >
                          <div className="timeline-rail" aria-hidden="true">
                            <span
                              className={`timeline-dot ${
                                (ev.severity || "").toLowerCase() === "critical"
                                  ? "critical"
                                  : (ev.severity || "").toLowerCase() === "high"
                                  ? "high"
                                  : "verified"
                              }`}
                            />
                            {idx < activeIncident.timeline.length - 1 && (
                              <span className="timeline-line" />
                            )}
                          </div>
                          <div className="timeline-body">
                            <div className="timeline-title-row">
                              <span className="mono" style={{ color: "var(--accent-blue)" }}>
                                EVT-{ev.id}
                              </span>
                              <span className="timeline-title">{ev.type}</span>
                              {ev.ruleId && (
                                <span className="rule-pill">{ev.ruleId}</span>
                              )}
                            </div>
                            <div className="timeline-meta">
                              <span className="mono">{ev.targetResource}</span>
                              {ev.actorLabel && <span>• Actor: {ev.actorLabel}</span>}
                              <span>• EVD-{ev.id}</span>
                            </div>
                          </div>
                          <span className="mono" style={{ color: "var(--text-muted)", fontSize: "11px" }}>
                            {formatUtcTimestamp(ev.timestamp)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

              {/* Simulated Containment */}
              <div className="sub-section">
                <h3 className="sub-section-title">
                  <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                    <IconLock size={13} />
                    <span>Simulated Containment (Local Only)</span>
                  </span>
                  <span className="demo-tag">No Real Systems Modified</span>
                </h3>

                {!isSynthetic && (
                  <form
                    onSubmit={(e) => handleContainment(e, activeIncident.id)}
                    style={{
                      display: "flex",
                      gap: "8px",
                      flexWrap: "wrap",
                      marginBottom: "10px",
                    }}
                  >
                    <select
                      className="select"
                      value={containmentType}
                      onChange={(e) => setContainmentType(e.target.value)}
                      aria-label="Simulated containment action"
                    >
                      {CONTAINMENT_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      className="input"
                      style={{ flex: 1, minWidth: "170px" }}
                      placeholder="Target synthetic ID (optional)"
                      value={containmentTarget}
                      onChange={(e) => setContainmentTarget(e.target.value)}
                      aria-label="Target synthetic ID"
                    />
                    <button
                      type="submit"
                      className="btn btn-sm btn-primary"
                      disabled={runningContainment}
                    >
                      {runningContainment ? "Recording..." : "Run Simulated Action"}
                    </button>
                  </form>
                )}

                {(activeIncident.containmentActions || []).length === 0 ? (
                  <p style={{ margin: 0, color: "var(--text-muted)", fontSize: "12px" }}>
                    No simulated containment actions recorded yet.
                  </p>
                ) : (
                  <div className="notes-list">
                    {activeIncident.containmentActions.map((act) => (
                      <div key={act.id} className="note-entry containment">
                        <div className="note-entry-meta">
                          <span className="mono">{act.actionType}</span>
                          <span>
                            {act.simulated ? "SIMULATED • " : ""}
                            {formatUtcTimestamp(act.performedAt)}
                          </span>
                        </div>
                        <div className="note-entry-text">{act.summary}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Persisted Analyst Notes */}
              <div className="sub-section">
                <h3 className="sub-section-title">
                  <span>Analyst Investigation Notes</span>
                  {isSynthetic && (
                    <span className="demo-tag">Local Session Only</span>
                  )}
                </h3>

                <form
                  className="notes-form"
                  onSubmit={(e) => handleAddNote(e, activeIncident.id)}
                >
                  <textarea
                    className="textarea"
                    rows={3}
                    placeholder="Record triage findings, verification steps, or containment rationale..."
                    value={noteDraft}
                    onChange={(e) => setNoteDraft(e.target.value)}
                    aria-label="Add analyst note"
                  />
                  <div style={{ display: "flex", justifyContent: "flex-end" }}>
                    <button
                      type="submit"
                      className="btn btn-sm btn-primary"
                      disabled={!noteDraft.trim() || savingNote}
                    >
                      {savingNote ? "Saving..." : "Add Analyst Note"}
                    </button>
                  </div>
                </form>

                <div className="notes-list">
                  {(activeIncident.notesHistory || []).length === 0 ? (
                    <p style={{ margin: 0, color: "var(--text-muted)", fontSize: "12px" }}>
                      No analyst notes recorded for this incident yet.
                    </p>
                  ) : (
                    activeIncident.notesHistory.map((note) => (
                      <div key={note.id} className="note-entry">
                        <div className="note-entry-meta">
                          <span style={{ fontWeight: 600, color: "var(--text-secondary)" }}>
                            {note.author}
                          </span>
                          <span className="mono">
                            {formatUtcTimestamp(note.timestamp)}
                          </span>
                        </div>
                        <div className="note-entry-text">{note.text}</div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </section>
          ) : null}
        </div>
      )}
    </>
  );
}
