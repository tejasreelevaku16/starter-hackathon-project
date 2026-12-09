import React from "react";
import SeverityBadge from "./SeverityBadge.jsx";
import StatusBadge from "./StatusBadge.jsx";

export default function IncidentCard({
  incident,
  isSelected,
  onOpen,
  isSynthetic = false,
}) {
  function handleKeyDown(e) {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onOpen(incident);
    }
  }

  return (
    <article
      className={`incident-card clickable-card ${isSelected ? "selected" : ""}`}
      onClick={() => onOpen(incident)}
      onKeyDown={handleKeyDown}
      tabIndex={0}
      role="button"
      aria-pressed={isSelected}
    >
      <div className="incident-card-top">
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <span className="mono" style={{ color: "var(--accent-cyan)" }}>
            {incident.id}
          </span>
          {isSynthetic && (
            <span className="demo-tag">Demo</span>
          )}
        </div>
        <SeverityBadge severity={incident.severity} />
      </div>

      <h3 className="incident-card-title">{incident.title}</h3>

      <div className="incident-card-meta">
        <div>Detected: {incident.detectionTime}</div>
        <div>Decoy Credential: {incident.decoyCredentialId}</div>
      </div>

      <div className="incident-card-top" style={{ marginTop: "auto" }}>
        <StatusBadge status={incident.status} />
        <button
          type="button"
          className="btn btn-sm btn-primary"
          onClick={(e) => {
            e.stopPropagation();
            onOpen(incident);
          }}
        >
          {isSelected ? "Viewing" : "Open Incident"}
        </button>
      </div>
    </article>
  );
}
