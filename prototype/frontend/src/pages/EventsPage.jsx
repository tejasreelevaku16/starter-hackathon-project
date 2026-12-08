import React, { useEffect, useState } from "react";
import EventsTable from "../components/EventsTable.jsx";
import SeverityBadge from "../components/SeverityBadge.jsx";
import StatusBadge from "../components/StatusBadge.jsx";
import LoadingIndicator from "../components/LoadingIndicator.jsx";
import ErrorMessage from "../components/ErrorMessage.jsx";
import { getEvents } from "../services/api.js";

const SEVERITY_OPTIONS = ["All", "Critical", "High", "Medium", "Low"];

export default function EventsPage({ onSyntheticStatusChange }) {
  const [events, setEvents] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [severityFilter, setSeverityFilter] = useState("All");
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState(null);

  async function loadEvents() {
    setLoading(true);
    const result = await getEvents();
    const list = result.data || [];
    setEvents(list);
    setSelectedEvent(list[0] || null);
    onSyntheticStatusChange(result.isSynthetic);
    setErrorMsg(result.error || null);
    setLoading(false);
  }

  useEffect(() => {
    loadEvents();
  }, []);

  const filteredEvents = events.filter((item) => {
    const matchesSeverity =
      severityFilter === "All" ||
      item.severity.toLowerCase() === severityFilter.toLowerCase();

    const query = searchTerm.trim().toLowerCase();
    const matchesSearch =
      query === "" ||
      item.id.toLowerCase().includes(query) ||
      item.type.toLowerCase().includes(query) ||
      item.sourceIp.toLowerCase().includes(query) ||
      item.targetResource.toLowerCase().includes(query);

    return matchesSeverity && matchesSearch;
  });

  function handleResetFilters() {
    setSearchTerm("");
    setSeverityFilter("All");
  }

  if (loading) {
    return <LoadingIndicator message="Loading security events..." />;
  }

  return (
    <>
      {errorMsg && (
        <ErrorMessage
          message={errorMsg}
          onRetry={loadEvents}
          variant="warning"
        />
      )}

      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Security Event Log</h2>
            <p className="card-subtitle">
              Search and filter observed canary and decoy credential events
            </p>
          </div>
          <span className="mono" style={{ color: "var(--text-secondary)" }}>
            Showing {filteredEvents.length} of {events.length} events
          </span>
        </div>

        <div className="filter-bar" style={{ marginBottom: "16px" }}>
          <input
            type="text"
            className="input"
            placeholder="Search by Event ID, type, source IP, or target resource..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            aria-label="Search security events"
          />

          <select
            className="select"
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value)}
            aria-label="Filter by severity"
          >
            {SEVERITY_OPTIONS.map((level) => (
              <option key={level} value={level}>
                Severity: {level}
              </option>
            ))}
          </select>

          <button
            type="button"
            className="btn"
            onClick={handleResetFilters}
          >
            Clear Filters
          </button>
        </div>

        <EventsTable
          events={filteredEvents}
          selectedEventId={selectedEvent?.id}
          onSelectEvent={setSelectedEvent}
        />
      </section>

      {selectedEvent && (
        <section className="card" aria-label="Selected event details">
          <div className="card-header">
            <div>
              <h2 className="card-title">
                Event Details: <span className="mono">{selectedEvent.id}</span>
              </h2>
              <p className="card-subtitle">
                Rule-based detection metadata for the selected event
              </p>
            </div>
            <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
              <SeverityBadge severity={selectedEvent.severity} />
              <StatusBadge status={selectedEvent.status} />
            </div>
          </div>

          <div className="detail-grid" style={{ marginBottom: "12px" }}>
            <div className="detail-field">
              <div className="detail-label">Event Type</div>
              <div className="detail-value">{selectedEvent.type}</div>
            </div>
            <div className="detail-field">
              <div className="detail-label">Source IP</div>
              <div className="detail-value mono">{selectedEvent.sourceIp}</div>
            </div>
            <div className="detail-field">
              <div className="detail-label">Timestamp</div>
              <div className="detail-value">{selectedEvent.timestamp}</div>
            </div>
            <div className="detail-field">
              <div className="detail-label">Matched Rule</div>
              <div className="detail-value mono">
                {selectedEvent.ruleMatched || "N/A"}
              </div>
            </div>
          </div>

          <div className="detail-field" style={{ marginBottom: "12px" }}>
            <div className="detail-label">Target Resource</div>
            <div className="detail-value mono">
              {selectedEvent.targetResource}
            </div>
          </div>

          <div className="detail-field">
            <div className="detail-label">Observed Event Summary</div>
            <div className="detail-value">{selectedEvent.details}</div>
          </div>
        </section>
      )}
    </>
  );
}
