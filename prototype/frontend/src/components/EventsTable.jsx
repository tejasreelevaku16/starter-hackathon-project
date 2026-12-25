import React from "react";
import SeverityBadge from "./SeverityBadge.jsx";
import StatusBadge from "./StatusBadge.jsx";
import { formatUtcTimestamp } from "../services/api.js";

export default function EventsTable({
  events,
  selectedEventId,
  onSelectEvent,
  compact = false,
  emptyMessage = "No security events match your current filters.",
}) {
  if (!events || events.length === 0) {
    return (
      <p style={{ color: "var(--text-secondary)", margin: 0 }}>
        {emptyMessage}
      </p>
    );
  }

  function handleRowKeyDown(e, eventItem) {
    if (!onSelectEvent) return;
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onSelectEvent(eventItem);
    }
  }

  return (
    <div className="table-wrapper">
      <table className="data-table">
        <thead>
          <tr>
            <th>Event ID</th>
            <th>Event Type</th>
            {!compact && <th>Actor / Session</th>}
            <th>Target Resource</th>
            {!compact && <th>Rule Matched</th>}
            <th>Timestamp</th>
            <th>Severity</th>
            <th>Status</th>
            {onSelectEvent && <th>Action</th>}
          </tr>
        </thead>
        <tbody>
          {events.map((eventItem) => {
            const isSelected = selectedEventId === eventItem.id;
            const clickable = Boolean(onSelectEvent);
            const actorDisplay =
              eventItem.actorLabel ||
              (eventItem.sourceIp && eventItem.sourceIp !== "Not recorded"
                ? eventItem.sourceIp
                : "Not provided");
            return (
              <tr
                key={eventItem.id}
                className={`${isSelected ? "selected-row" : ""} ${
                  clickable ? "clickable-row" : ""
                }`.trim()}
                onClick={clickable ? () => onSelectEvent(eventItem) : undefined}
                onKeyDown={
                  clickable ? (e) => handleRowKeyDown(e, eventItem) : undefined
                }
                tabIndex={clickable ? 0 : undefined}
                aria-selected={clickable ? isSelected : undefined}
              >
                <td className="mono cell-nowrap">
                  {String(eventItem.id).startsWith("EVT-")
                    ? eventItem.id
                    : `EVT-${eventItem.id}`}
                </td>
                <td className="cell-nowrap" style={{ fontWeight: 500 }}>
                  {eventItem.type}
                </td>
                {!compact && (
                  <td className="mono cell-nowrap" style={{ color: "var(--text-secondary)" }}>
                    {actorDisplay}
                  </td>
                )}
                <td
                  className="mono cell-ellipsis"
                  title={eventItem.targetResource}
                >
                  {eventItem.targetResource}
                </td>
                {!compact && (
                  <td className="cell-nowrap">
                    {eventItem.ruleId ? (
                      <span className="rule-pill">{eventItem.ruleId}</span>
                    ) : (
                      <span style={{ color: "var(--text-muted)", fontSize: "11.5px" }}>
                        Legacy / None
                      </span>
                    )}
                  </td>
                )}
                <td
                  className="mono cell-nowrap"
                  style={{ color: "var(--text-muted)", fontSize: "11.5px" }}
                >
                  {formatUtcTimestamp(eventItem.timestamp)}
                </td>
                <td className="cell-nowrap">
                  <SeverityBadge severity={eventItem.severity} />
                </td>
                <td className="cell-nowrap">
                  <StatusBadge status={eventItem.status} />
                </td>
                {onSelectEvent && (
                  <td className="cell-nowrap">
                    <button
                      type="button"
                      className={`btn btn-sm ${
                        isSelected ? "btn-primary" : "btn-ghost"
                      }`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectEvent(eventItem);
                      }}
                    >
                      {isSelected ? "Viewing" : "Inspect"}
                    </button>
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
