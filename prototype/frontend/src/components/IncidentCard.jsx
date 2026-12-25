import React from "react";
import SeverityBadge from "./SeverityBadge.jsx";
import StatusBadge from "./StatusBadge.jsx";
import { formatUtcTimestamp } from "../services/api.js";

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
      className={`incident-card ${isSelected ? "selected" : ""}`}
      onClick={() => onOpen(incident)}
      onKeyDown={handleKeyDown}
      tabIndex={0}
      role="button"
      aria-pressed={isSelected}
    >
      <div className="incident-card-top">
        <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
          <span className="mono" style={{ color: "var(--accent-blue)", fontWeight: 600 }}>
            {String(incident.id).startsWith("INC-")
              ? incident.id
              : `INC-${incident.id}`}
          </span>
          {isSynthetic && <span className="demo-tag">Demo</span>}
        </div>
        <SeverityBadge severity={incident.severity} />
      </div>

      <h3 className="incident-card-title">{incident.title}</h3>

      <div className="incident-card-meta">
        <div className="mono">{formatUtcTimestamp(incident.detectionTime)}</div>
        {incident.ruleId && (
          <div style={{ marginTop: "2px" }}>
            <span className="rule-pill">{incident.ruleId}</span>
          </div>
        )}
      </div>

      <div className="incident-card-top" style={{ marginTop: "4px" }}>
        <StatusBadge status={incident.status} />
        <span style={{ fontSize: "11px", color: "var(--text-muted)" }}>
          {(incident.relatedEventIds || []).length} event(s)
        </span>
      </div>
    </article>
  );
}
