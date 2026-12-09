import React from "react";
import SeverityBadge from "./SeverityBadge.jsx";
import StatusBadge from "./StatusBadge.jsx";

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
            {!compact && <th>Source IP</th>}
            <th>Target Resource</th>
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
                <td className="mono">{eventItem.id}</td>
                <td>{eventItem.type}</td>
                {!compact && <td className="mono">{eventItem.sourceIp}</td>}
                <td className="mono">{eventItem.targetResource}</td>
                <td>{eventItem.timestamp}</td>
                <td>
                  <SeverityBadge severity={eventItem.severity} />
                </td>
                <td>
                  <StatusBadge status={eventItem.status} />
                </td>
                {onSelectEvent && (
                  <td>
                    <button
                      type="button"
                      className="btn btn-sm btn-primary"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectEvent(eventItem);
                      }}
                    >
                      {isSelected ? "Viewing" : "Details"}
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
