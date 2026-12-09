import React, { useEffect, useMemo, useState } from "react";
import EventsTable from "../components/EventsTable.jsx";
import SeverityBadge from "../components/SeverityBadge.jsx";
import StatusBadge from "../components/StatusBadge.jsx";
import LoadingIndicator from "../components/LoadingIndicator.jsx";
import ErrorMessage from "../components/ErrorMessage.jsx";
import { getEvents } from "../services/api.js";

const SEVERITY_OPTIONS = ["All", "Critical", "High", "Medium", "Low"];

export default function EventsPage({
  onSyntheticStatusChange,
  initialSelectedEventId = null,
  onClearInitialSelection,
}) {
  const [events, setEvents] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [severityFilter, setSeverityFilter] = useState("All");
  const [eventTypeFilter, setEventTypeFilter] = useState("All");
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState(null);
  const [isSynthetic, setIsSynthetic] = useState(false);

  async function loadEvents() {
    setLoading(true);
    const result = await getEvents();
    const list = result.data || [];
    setEvents(list);
    setIsSynthetic(Boolean(result.isSynthetic));
    onSyntheticStatusChange(Boolean(result.isSynthetic));
    setErrorMsg(result.error || null);

    if (initialSelectedEventId) {
      const matched = list.find((item) => item.id === initialSelectedEventId);
      setSelectedEvent(matched || list[0] || null);
      if (onClearInitialSelection) {
        onClearInitialSelection();
      }
    } else {
      setSelectedEvent((prev) => {
        if (prev) {
          const stillExists = list.find((item) => item.id === prev.id);
          if (stillExists) return stillExists;
        }
        return list[0] || null;
      });
    }

    setLoading(false);
  }

  useEffect(() => {
    loadEvents();
  }, []);

  useEffect(() => {
    if (initialSelectedEventId && events.length > 0) {
      const matched = events.find((item) => item.id === initialSelectedEventId);
      if (matched) {
        setSelectedEvent(matched);
      }
      if (onClearInitialSelection) {
        onClearInitialSelection();
      }
    }
  }, [initialSelectedEventId, events]);

  const eventTypeOptions = useMemo(() => {
    const types = Array.from(
      new Set(events.map((item) => item.type).filter(Boolean))
    );
    return ["All", ...types];
  }, [events]);

  const filteredEvents = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();

    return events.filter((item) => {
      const matchesSeverity =
        severityFilter === "All" ||
        (item.severity || "").toLowerCase() === severityFilter.toLowerCase();

      const matchesType =
        eventTypeFilter === "All" || item.type === eventTypeFilter;

      const matchesSearch =
        query === "" ||
        (item.id || "").toLowerCase().includes(query) ||
        (item.type || "").toLowerCase().includes(query) ||
        (item.sourceIp || "").toLowerCase().includes(query) ||
        (item.targetResource || "").toLowerCase().includes(query) ||
        (item.ruleMatched || "").toLowerCase().includes(query) ||
        (item.details || "").toLowerCase().includes(query);

      return matchesSeverity && matchesType && matchesSearch;
    });
  }, [events, searchTerm, severityFilter, eventTypeFilter]);

  const hasActiveFilters =
    searchTerm.trim() !== "" ||
    severityFilter !== "All" ||
    eventTypeFilter !== "All";

  function handleResetFilters() {
    setSearchTerm("");
    setSeverityFilter("All");
    setEventTypeFilter("All");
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
            <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
              <h2 className="card-title">Security Event Log</h2>
              {isSynthetic && <span className="demo-tag">Demonstration Data</span>}
            </div>
            <p className="card-subtitle">
              Click any event row to inspect full telemetry, source IP, target resource, and matched rule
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
            placeholder="Search by Event ID, type, source IP, target resource, or rule..."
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

          <select
            className="select"
            value={eventTypeFilter}
            onChange={(e) => setEventTypeFilter(e.target.value)}
            aria-label="Filter by event type"
          >
            {eventTypeOptions.map((typeOption) => (
              <option key={typeOption} value={typeOption}>
                Type: {typeOption}
              </option>
            ))}
          </select>

          <button
            type="button"
            className="btn"
            onClick={handleResetFilters}
            disabled={!hasActiveFilters}
          >
            Clear Filters
          </button>
        </div>

        {events.length === 0 ? (
          <div className="empty-state">
            <p style={{ margin: "0 0 10px", color: "var(--text-secondary)" }}>
              No security events have been recorded yet.
            </p>
            <button type="button" className="btn btn-sm" onClick={loadEvents}>
              Refresh Events
            </button>
          </div>
        ) : filteredEvents.length === 0 ? (
          <div className="empty-state">
            <p style={{ margin: "0 0 10px", color: "var(--text-secondary)" }}>
              No security events match the active search or filter criteria.
            </p>
            <button
              type="button"
              className="btn btn-sm btn-primary"
              onClick={handleResetFilters}
            >
              Reset All Filters
            </button>
          </div>
        ) : (
          <EventsTable
            events={filteredEvents}
            selectedEventId={selectedEvent?.id}
            onSelectEvent={setSelectedEvent}
          />
        )}
      </section>

      {selectedEvent && (
        <section className="card detail-panel" aria-label="Selected event details">
          <div className="card-header">
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                <h2 className="card-title">
                  Event Details: <span className="mono">{selectedEvent.id}</span>
                </h2>
                {isSynthetic && <span className="demo-tag">Demonstration Data</span>}
              </div>
              <p className="card-subtitle">
                Rule-based detection metadata for the selected security event
              </p>
            </div>
            <div style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
              <SeverityBadge severity={selectedEvent.severity} />
              <StatusBadge status={selectedEvent.status} />
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setSelectedEvent(null)}
              >
                Close Details
              </button>
            </div>
          </div>

          <div className="detail-grid" style={{ marginBottom: "12px" }}>
            <div className="detail-field">
              <div className="detail-label">Event ID</div>
              <div className="detail-value mono">{selectedEvent.id}</div>
            </div>
            <div className="detail-field">
              <div className="detail-label">Event Type</div>
              <div className="detail-value">{selectedEvent.type}</div>
            </div>
            <div className="detail-field">
              <div className="detail-label">Timestamp</div>
              <div className="detail-value">{selectedEvent.timestamp}</div>
            </div>
            <div className="detail-field">
              <div className="detail-label">Source IP</div>
              <div className="detail-value mono">{selectedEvent.sourceIp}</div>
            </div>
            <div className="detail-field">
              <div className="detail-label">Severity</div>
              <div className="detail-value">
                <SeverityBadge severity={selectedEvent.severity} />
              </div>
            </div>
            <div className="detail-field">
              <div className="detail-label">Matched Rule</div>
              <div className="detail-value mono">
                {selectedEvent.ruleMatched || "Not provided"}
              </div>
            </div>
          </div>

          <div className="detail-field" style={{ marginBottom: "12px" }}>
            <div className="detail-label">Target Resource</div>
            <div className="detail-value mono">
              {selectedEvent.targetResource}
            </div>
          </div>

          {(selectedEvent.credentialId || selectedEvent.journeyId) && (
            <div className="detail-grid" style={{ marginBottom: "12px" }}>
              {selectedEvent.credentialId && (
                <div className="detail-field">
                  <div className="detail-label">Associated Decoy Credential</div>
                  <div className="detail-value mono">{selectedEvent.credentialId}</div>
                </div>
              )}
              {selectedEvent.journeyId && (
                <div className="detail-field">
                  <div className="detail-label">Credential Journey ID</div>
                  <div className="detail-value mono">{selectedEvent.journeyId}</div>
                </div>
              )}
            </div>
          )}

          <div className="detail-field">
            <div className="detail-label">Observed Event Summary</div>
            <div className="detail-value">{selectedEvent.details}</div>
          </div>
        </section>
      )}
    </>
  );
}
