import React, { useEffect, useMemo, useRef, useState } from "react";
import EventsTable from "../components/EventsTable.jsx";
import SeverityBadge from "../components/SeverityBadge.jsx";
import StatusBadge from "../components/StatusBadge.jsx";
import LoadingIndicator from "../components/LoadingIndicator.jsx";
import ErrorMessage from "../components/ErrorMessage.jsx";
import { IconRefresh, IconSearch } from "../components/Icons.jsx";
import { formatUtcTimestamp, getEvents } from "../services/api.js";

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
  const [ruleFilter, setRuleFilter] = useState("All");
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState(null);
  const [isSynthetic, setIsSynthetic] = useState(false);
  const detailRef = useRef(null);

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
      if (onClearInitialSelection) onClearInitialSelection();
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
      if (matched) setSelectedEvent(matched);
      if (onClearInitialSelection) onClearInitialSelection();
    }
  }, [initialSelectedEventId, events]);

  const eventTypeOptions = useMemo(() => {
    const types = Array.from(
      new Set(events.map((item) => item.type).filter(Boolean))
    );
    return ["All", ...types];
  }, [events]);

  const ruleOptions = useMemo(() => {
    const rules = Array.from(
      new Set(events.map((item) => item.ruleId).filter(Boolean))
    );
    return ["All", ...rules];
  }, [events]);

  const filteredEvents = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    return events.filter((item) => {
      const matchesSeverity =
        severityFilter === "All" ||
        (item.severity || "").toLowerCase() === severityFilter.toLowerCase();
      const matchesType =
        eventTypeFilter === "All" || item.type === eventTypeFilter;
      const matchesRule =
        ruleFilter === "All" || (item.ruleId || "") === ruleFilter;
      const matchesSearch =
        query === "" ||
        (item.id || "").toLowerCase().includes(query) ||
        (item.type || "").toLowerCase().includes(query) ||
        (item.actorLabel || "").toLowerCase().includes(query) ||
        (item.sourceIp || "").toLowerCase().includes(query) ||
        (item.targetResource || "").toLowerCase().includes(query) ||
        (item.ruleId || "").toLowerCase().includes(query) ||
        (item.credentialId || "").toLowerCase().includes(query) ||
        (item.journeyId || "").toLowerCase().includes(query) ||
        (item.details || "").toLowerCase().includes(query);

      return matchesSeverity && matchesType && matchesRule && matchesSearch;
    });
  }, [events, searchTerm, severityFilter, eventTypeFilter, ruleFilter]);

  const hasActiveFilters =
    searchTerm.trim() !== "" ||
    severityFilter !== "All" ||
    eventTypeFilter !== "All" ||
    ruleFilter !== "All";

  function handleResetFilters() {
    setSearchTerm("");
    setSeverityFilter("All");
    setEventTypeFilter("All");
    setRuleFilter("All");
  }

  function handleSelectEvent(ev) {
    setSelectedEvent(ev);
    requestAnimationFrame(() => {
      detailRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
      });
    });
  }

  if (loading) {
    return <LoadingIndicator message="Loading security event stream..." />;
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
              <h2 className="card-title">Security Event Investigation Stream</h2>
              {isSynthetic && <span className="demo-tag">Demonstration Data</span>}
            </div>
            <p className="card-subtitle">
              Append-only telemetry stream evaluated by deterministic detection rules
            </p>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <span className="mono" style={{ color: "var(--text-muted)" }}>
              {filteredEvents.length} / {events.length} events
            </span>
            <button type="button" className="btn btn-sm btn-ghost" onClick={loadEvents}>
              <IconRefresh size={12} />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        <div className="filter-bar" style={{ marginBottom: "14px" }}>
          <div className="search-input-wrap">
            <span className="search-input-icon">
              <IconSearch size={14} />
            </span>
            <input
              type="text"
              className="input"
              placeholder="Search event ID, actor, resource, rule, credential, or journey..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              aria-label="Search security events"
            />
          </div>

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

          {ruleOptions.length > 1 && (
            <select
              className="select"
              value={ruleFilter}
              onChange={(e) => setRuleFilter(e.target.value)}
              aria-label="Filter by detection rule"
            >
              {ruleOptions.map((rule) => (
                <option key={rule} value={rule}>
                  Rule: {rule}
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            className="btn btn-ghost"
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
            <button type="button" className="btn btn-sm btn-primary" onClick={loadEvents}>
              Refresh Events
            </button>
          </div>
        ) : filteredEvents.length === 0 ? (
          <div className="empty-state">
            <p style={{ margin: "0 0 10px", color: "var(--text-secondary)" }}>
              No security events match your active filter criteria.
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
            onSelectEvent={handleSelectEvent}
          />
        )}
      </section>

      {selectedEvent && (
        <section
          ref={detailRef}
          className="card detail-panel"
          aria-label="Selected event details"
        >
          <div className="card-header">
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                <h2 className="card-title">
                  Telemetry Inspector:{" "}
                  <span className="mono" style={{ color: "var(--accent-blue)" }}>
                    {String(selectedEvent.id).startsWith("EVT-")
                      ? selectedEvent.id
                      : `EVT-${selectedEvent.id}`}
                  </span>
                </h2>
                {selectedEvent.ruleId && (
                  <span className="rule-pill">{selectedEvent.ruleId}</span>
                )}
                {selectedEvent.repeatedActivity && (
                  <span className="badge severity-high">Repeated Activity</span>
                )}
                {isSynthetic && <span className="demo-tag">Demo Data</span>}
              </div>
              <p className="card-subtitle">
                Rule evaluation metadata, attribution scope, and evidence-chain anchor
              </p>
            </div>
            <div style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
              <SeverityBadge severity={selectedEvent.severity} />
              <StatusBadge status={selectedEvent.status} />
              <button
                type="button"
                className="btn btn-sm btn-ghost"
                onClick={() => setSelectedEvent(null)}
              >
                Close
              </button>
            </div>
          </div>

          <div className="detail-grid" style={{ marginBottom: "10px" }}>
            <div className="detail-field">
              <div className="detail-label">Event Type</div>
              <div className="detail-value" style={{ fontWeight: 500 }}>
                {selectedEvent.type}
              </div>
            </div>
            <div className="detail-field">
              <div className="detail-label">Timestamp (UTC)</div>
              <div className="detail-value mono">
                {formatUtcTimestamp(selectedEvent.timestamp)}
              </div>
            </div>
            <div className="detail-field">
              <div className="detail-label">Actor / Session Label</div>
              <div className="detail-value mono">
                {selectedEvent.actorLabel || "Not provided"}
              </div>
            </div>
            <div className="detail-field">
              <div className="detail-label">Observed Source IP</div>
              <div className="detail-value mono">
                {selectedEvent.sourceIp || "Not recorded"}
              </div>
            </div>
            <div className="detail-field">
              <div className="detail-label">Target Resource</div>
              <div className="detail-value mono">
                {selectedEvent.targetResource}
              </div>
            </div>
            {selectedEvent.confidence !== null && selectedEvent.confidence !== undefined && (
              <div className="detail-field">
                <div className="detail-label">Detection Confidence</div>
                <div className="detail-value">
                  <span className="mono">
                    {Math.round(selectedEvent.confidence * 100)}%
                  </span>
                  <div className="confidence-meter">
                    <div className="confidence-track">
                      <div
                        className="confidence-fill"
                        style={{
                          width: `${Math.round(selectedEvent.confidence * 100)}%`,
                        }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {(selectedEvent.credentialId || selectedEvent.journeyId) && (
            <div className="detail-grid" style={{ marginBottom: "10px" }}>
              {selectedEvent.credentialId && (
                <div className="detail-field">
                  <div className="detail-label">Associated Decoy Credential</div>
                  <div className="detail-value mono">
                    {selectedEvent.credentialId}
                  </div>
                </div>
              )}
              {selectedEvent.journeyId && (
                <div className="detail-field">
                  <div className="detail-label">Credential Journey ID</div>
                  <div className="detail-value mono" style={{ color: "var(--accent-blue)" }}>
                    {selectedEvent.journeyId}
                  </div>
                </div>
              )}
            </div>
          )}

          {selectedEvent.integrityHash && (
            <div className="detail-field" style={{ marginBottom: "10px" }}>
              <div className="detail-label">SHA-256 Event Integrity Hash</div>
              <div className="hash-full">{selectedEvent.integrityHash}</div>
            </div>
          )}

          <div className="detail-field">
            <div className="detail-label">Explainable Detection Reason</div>
            <div className="detail-value">{selectedEvent.details}</div>
          </div>
        </section>
      )}
    </>
  );
}
