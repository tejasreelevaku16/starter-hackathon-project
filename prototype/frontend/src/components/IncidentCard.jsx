import React from "react";
import SeverityBadge from "./SeverityBadge.jsx";
import StatusBadge from "./StatusBadge.jsx";

export default function IncidentCard({ incident, isSelected, onOpen }) {
  return (
    <article className={`incident-card ${isSelected ? "selected" : ""}`}>
      <div className="incident-card-top">
        <span className="mono" style={{ color: "var(--accent-cyan)" }}>
          {incident.id}
        </span>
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
          onClick={() => onOpen(incident)}
        >
          {isSelected ? "Opened" : "Open Incident"}
        </button>
      </div>
    </article>
  );
}
