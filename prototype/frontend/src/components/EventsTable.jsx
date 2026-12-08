import React from "react";
import SeverityBadge from "./SeverityBadge.jsx";
import StatusBadge from "./StatusBadge.jsx";

export default function EventsTable({
  events,
  selectedEventId,
  onSelectEvent,
  compact = false,
}) {
  if (!events || events.length === 0) {
    return (
      <p style={{ color: "var(--text-secondary)", margin: 0 }}>
        No security events match your current filters.
      </p>
    );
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
            return (
              <tr
                key={eventItem.id}
                className={isSelected ? "selected-row" : ""}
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
                      onClick={() => onSelectEvent(eventItem)}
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
