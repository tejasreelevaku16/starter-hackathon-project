import React from "react";

export default function SummaryCard({
  label,
  value,
  note,
  accent = "cyan",
  icon = null,
  compact = false,
}) {
  const accentClass =
    accent === "green"
      ? "accent-green"
      : accent === "high"
      ? "accent-high"
      : accent === "critical"
      ? "accent-critical"
      : "";

  return (
    <div className={`summary-card ${accentClass}`}>
      <div className="summary-card-top">
        <div className="summary-label">{label}</div>
        {icon && <span className="summary-icon">{icon}</span>}
      </div>
      <div className={`summary-value ${compact ? "compact-value" : ""}`}>
        {value}
      </div>
      {note && <div className="summary-note">{note}</div>}
    </div>
  );
}
