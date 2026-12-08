import React from "react";

export default function SeverityBadge({ severity }) {
  const normalized = (severity || "low").toLowerCase();

  const classMap = {
    critical: "severity-critical",
    high: "severity-high",
    medium: "severity-medium",
    low: "severity-low",
  };

  const badgeClass = classMap[normalized] || "severity-low";

  return <span className={`badge ${badgeClass}`}>{severity || "Low"}</span>;
}
