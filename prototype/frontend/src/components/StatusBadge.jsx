import React from "react";

export default function StatusBadge({ status }) {
  const normalized = (status || "").toLowerCase();

  let statusClass = "status-neutral";

  if (
    normalized === "verified" ||
    normalized === "closed" ||
    normalized === "reviewed"
  ) {
    statusClass = "status-verified";
  } else if (
    normalized === "failed" ||
    normalized === "escalated" ||
    normalized === "alert triggered"
  ) {
    statusClass = "status-failed";
  } else if (
    normalized === "under investigation" ||
    normalized === "new" ||
    normalized === "logged"
  ) {
    statusClass = "status-investigating";
  }

  return <span className={`badge ${statusClass}`}>{status || "Unknown"}</span>;
}
