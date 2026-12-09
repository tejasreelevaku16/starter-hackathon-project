import React, { useEffect, useMemo, useState } from "react";
import StatusBadge from "../components/StatusBadge.jsx";
import LoadingIndicator from "../components/LoadingIndicator.jsx";
import ErrorMessage from "../components/ErrorMessage.jsx";
import { getDeceptionResources } from "../services/api.js";

const RESOURCE_CATEGORIES = [
  "All",
  "Decoy API Keys",
  "Canary Files",
  "Fake Admin Interfaces",
  "Fake Database Credentials",
  "Decoy Internal APIs",
];

function getStatusBadgeTone(statusText) {
  const normalized = (statusText || "").toLowerCase();
  if (normalized.includes("triggered")) {
    return "Alert Triggered";
  }
  if (normalized.includes("active") || normalized.includes("planted")) {
    return "Verified";
  }
  return statusText || "Unknown";
}

export default function DeceptionPage({ onSyntheticStatusChange }) {
  const [resources, setResources] = useState([]);
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedResource, setSelectedResource] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState(null);
  const [isSynthetic, setIsSynthetic] = useState(false);

  async function loadResources() {
    setLoading(true);
    const result = await getDeceptionResources();
    const list = result.data || [];
    setResources(list);
    setSelectedResource((prev) => {
      if (prev) {
        const match = list.find((item) => item.id === prev.id);
        if (match) return match;
      }
      return list[0] || null;
    });
    setIsSynthetic(Boolean(result.isSynthetic));
    onSyntheticStatusChange(Boolean(result.isSynthetic));
    setErrorMsg(result.error || null);
    setLoading(false);
  }

  useEffect(() => {
    loadResources();
  }, []);

  const categoryCounts = useMemo(() => {
    const counts = {};
    RESOURCE_CATEGORIES.slice(1).forEach((cat) => {
      counts[cat] = resources.filter((item) => item.category === cat).length;
    });
    return counts;
  }, [resources]);

  const filteredResources = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    return resources.filter((item) => {
      const matchesCategory =
        categoryFilter === "All" || item.category === categoryFilter;
      const matchesSearch =
        query === "" ||
        (item.id || "").toLowerCase().includes(query) ||
        (item.name || "").toLowerCase().includes(query) ||
        (item.category || "").toLowerCase().includes(query) ||
        (item.decoyIdentifier || "").toLowerCase().includes(query) ||
        (item.location || "").toLowerCase().includes(query);

      return matchesCategory && matchesSearch;
    });
  }, [resources, categoryFilter, searchTerm]);

  function handleRowKeyDown(e, resourceItem) {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      setSelectedResource(resourceItem);
    }
  }

  if (loading) {
    return <LoadingIndicator message="Loading deception environment inventory..." />;
  }

  return (
    <>
      {errorMsg && (
        <ErrorMessage
          message={errorMsg}
          onRetry={loadResources}
          variant="warning"
        />
      )}

      <div className="notice-box">
        <strong>Synthetic Deception Inventory:</strong> All API keys, canary
        files, admin facades, database strings, and internal endpoints listed
        below are fictitious traps for local detection demonstration. None
        grant access to real systems.
      </div>

      <section className="deception-summary-grid" aria-label="Synthetic resource categories">
        {RESOURCE_CATEGORIES.slice(1).map((cat) => {
          const isActive = categoryFilter === cat;
          return (
            <button
              key={cat}
              type="button"
              className={`deception-category-card ${isActive ? "active" : ""}`}
              onClick={() =>
                setCategoryFilter((prev) => (prev === cat ? "All" : cat))
              }
            >
              <div className="deception-cat-label">{cat}</div>
              <div className="deception-cat-count">{categoryCounts[cat] || 0}</div>
              <div className="deception-cat-note">
                {isActive ? "Filtered" : "Click to filter"}
              </div>
            </button>
          );
        })}
      </section>

      <section className="card">
        <div className="card-header">
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
              <h2 className="card-title">Deception Environment Assets</h2>
              {isSynthetic && <span className="demo-tag">Demonstration Data</span>}
            </div>
            <p className="card-subtitle">
              Inspect planted decoy credentials, canary files, fake admin portals, database traps, and decoy APIs
            </p>
          </div>
          <span className="mono" style={{ color: "var(--text-secondary)" }}>
            Showing {filteredResources.length} of {resources.length} resources
          </span>
        </div>

        <div className="filter-bar" style={{ marginBottom: "16px" }}>
          <input
            type="text"
            className="input"
            placeholder="Search by ID, resource name, decoy identifier, or path..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            aria-label="Search deception resources"
          />

          <select
            className="select"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter by deception category"
          >
            {RESOURCE_CATEGORIES.map((category) => (
              <option key={category} value={category}>
                Category: {category}
              </option>
            ))}
          </select>

          <button
            type="button"
            className="btn"
            onClick={() => {
              setCategoryFilter("All");
              setSearchTerm("");
            }}
            disabled={categoryFilter === "All" && searchTerm.trim() === ""}
          >
            Clear Filters
          </button>
        </div>

        {filteredResources.length === 0 ? (
          <div className="empty-state">
            <p style={{ margin: "0 0 10px", color: "var(--text-secondary)" }}>
              No synthetic deception resources match your current filter.
            </p>
            <button
              type="button"
              className="btn btn-sm btn-primary"
              onClick={() => {
                setCategoryFilter("All");
                setSearchTerm("");
              }}
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="table-wrapper">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Resource ID</th>
                  <th>Category</th>
                  <th>Resource Name</th>
                  <th>Decoy Identifier</th>
                  <th>Location / Endpoint</th>
                  <th>Demonstration Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredResources.map((item) => {
                  const isSelected = selectedResource?.id === item.id;
                  return (
                    <tr
                      key={item.id}
                      className={`clickable-row ${
                        isSelected ? "selected-row" : ""
                      }`}
                      onClick={() => setSelectedResource(item)}
                      onKeyDown={(e) => handleRowKeyDown(e, item)}
                      tabIndex={0}
                      aria-selected={isSelected}
                    >
                      <td className="mono">{item.id}</td>
                      <td>{item.category}</td>
                      <td>{item.name}</td>
                      <td className="mono">{item.decoyIdentifier}</td>
                      <td className="mono">{item.location}</td>
                      <td>
                        <span
                          className={`badge ${
                            getStatusBadgeTone(item.demonstrationStatus) ===
                            "Alert Triggered"
                              ? "status-failed"
                              : "status-verified"
                          }`}
                        >
                          {item.demonstrationStatus}
                        </span>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="btn btn-sm btn-primary"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedResource(item);
                          }}
                        >
                          {isSelected ? "Viewing" : "Inspect"}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {selectedResource && (
        <section className="card detail-panel" aria-label="Selected deception resource details">
          <div className="card-header">
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                <h2 className="card-title">
                  <span className="mono">{selectedResource.id}</span> —{" "}
                  {selectedResource.name}
                </h2>
                <span className="demo-tag">{selectedResource.category}</span>
              </div>
              <p className="card-subtitle">
                Synthetic deception resource configuration and telemetry status
              </p>
            </div>
            <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
              <StatusBadge
                status={getStatusBadgeTone(selectedResource.demonstrationStatus)}
              />
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setSelectedResource(null)}
              >
                Close Details
              </button>
            </div>
          </div>

          <div className="detail-grid" style={{ marginBottom: "12px" }}>
            <div className="detail-field">
              <div className="detail-label">Decoy Identifier</div>
              <div className="detail-value mono">
                {selectedResource.decoyIdentifier}
              </div>
            </div>
            <div className="detail-field">
              <div className="detail-label">Demonstration Status</div>
              <div className="detail-value">
                {selectedResource.demonstrationStatus}
              </div>
            </div>
            <div className="detail-field">
              <div className="detail-label">Planted Timestamp</div>
              <div className="detail-value">{selectedResource.plantedAt}</div>
            </div>
            <div className="detail-field">
              <div className="detail-label">Observed Triggers / Last Event</div>
              <div className="detail-value mono">
                {selectedResource.triggerCount !== null
                  ? `${selectedResource.triggerCount} trigger(s) • ${selectedResource.lastEventId}`
                  : selectedResource.lastEventId}
              </div>
            </div>
          </div>

          <div className="detail-field" style={{ marginBottom: "12px" }}>
            <div className="detail-label">Associated Location / Endpoint</div>
            <div className="detail-value mono">{selectedResource.location}</div>
          </div>

          <div className="detail-field">
            <div className="detail-label">Deception Purpose & Safety Scope</div>
            <div className="detail-value">{selectedResource.description}</div>
          </div>
        </section>
      )}
    </>
  );
}
