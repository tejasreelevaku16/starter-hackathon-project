import React from "react";

export default function SummaryCard({ label, value, note, accent = "cyan" }) {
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
      <div className="summary-label">{label}</div>
      <div className="summary-value">{value}</div>
      {note && <div className="summary-note">{note}</div>}
    </div>
  );
}
