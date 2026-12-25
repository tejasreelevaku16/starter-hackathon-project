import React, { useEffect, useMemo, useRef, useState } from "react";
import StatusBadge from "../components/StatusBadge.jsx";
import LoadingIndicator from "../components/LoadingIndicator.jsx";
import ErrorMessage from "../components/ErrorMessage.jsx";
import {
  IconDatabase,
  IconDeception,
  IconFile,
  IconKey,
  IconLock,
  IconRefresh,
  IconSearch,
  IconServer,
} from "../components/Icons.jsx";
import {
  formatUtcTimestamp,
  getDeceptionResources,
  updateDecoyStatus,
} from "../services/api.js";

const DEFAULT_CATEGORIES = [
  "Decoy API Keys",
  "Canary Files",
  "Fake Admin Interfaces",
  "Fake Database Credentials",
  "Decoy Internal APIs",
  "Synthetic Config Files",
];

function getCategoryIcon(category) {
  switch (category) {
    case "Decoy API Keys":
      return <IconKey size={16} />;
    case "Canary Files":
    case "Synthetic Config Files":
      return <IconFile size={16} />;
    case "Fake Admin Interfaces":
      return <IconLock size={16} />;
    case "Fake Database Credentials":
      return <IconDatabase size={16} />;
    case "Decoy Internal APIs":
      return <IconServer size={16} />;
    default:
      return <IconDeception size={16} />;
  }
}

function getStatusBadgeTone(statusText) {
  const normalized = (statusText || "").toLowerCase();
  if (normalized.includes("triggered")) return "Alert Triggered";
  if (normalized.includes("inactive")) return "Inactive";
  if (normalized.includes("active") || normalized.includes("planted")) {
    return "Verified";
  }
  return statusText || "Unknown";
}

export default function DeceptionPage({
  onSyntheticStatusChange,
  onOpenDecoyPortal = null,
}) {
  const [resources, setResources] = useState([]);
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedResource, setSelectedResource] = useState(null);
  const [toggleFeedback, setToggleFeedback] = useState(null);
  const [togglingId, setTogglingId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState(null);
  const [isSynthetic, setIsSynthetic] = useState(false);
  const detailPanelRef = useRef(null);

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

  const availableCategories = useMemo(() => {
    const extras = resources
      .map((item) => item.category)
      .filter((cat) => cat && !DEFAULT_CATEGORIES.includes(cat));
    return [...DEFAULT_CATEGORIES, ...Array.from(new Set(extras))];
  }, [resources]);

  const categoryCounts = useMemo(() => {
    const counts = {};
    availableCategories.forEach((cat) => {
      counts[cat] = resources.filter((item) => item.category === cat).length;
    });
    return counts;
  }, [availableCategories, resources]);

  const filteredResources = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    return resources.filter((item) => {
      const matchesCategory =
        categoryFilter === "All" || item.category === categoryFilter;
      const matchesStatus =
        statusFilter === "All" ||
        (item.status || item.demonstrationStatus || "").toLowerCase() ===
          statusFilter.toLowerCase();
      const boundIds = Array.isArray(item.boundCredentialIds)
        ? item.boundCredentialIds.join(" ")
        : "";
      const matchesSearch =
        query === "" ||
        (item.id || "").toLowerCase().includes(query) ||
        (item.name || "").toLowerCase().includes(query) ||
        (item.category || "").toLowerCase().includes(query) ||
        (item.decoyIdentifier || "").toLowerCase().includes(query) ||
        (item.location || "").toLowerCase().includes(query) ||
        (item.description || "").toLowerCase().includes(query) ||
        boundIds.toLowerCase().includes(query);

      return matchesCategory && matchesStatus && matchesSearch;
    });
  }, [resources, categoryFilter, statusFilter, searchTerm]);

  function handleInspectResource(resourceItem) {
    setSelectedResource(resourceItem);
    setToggleFeedback(null);
    requestAnimationFrame(() => {
      detailPanelRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
      });
    });
  }

  function handleRowKeyDown(e, resourceItem) {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      handleInspectResource(resourceItem);
    }
  }

  async function handleToggleActive(resourceItem) {
    const nextActive = !resourceItem.active;
    setTogglingId(resourceItem.id);
    setToggleFeedback(null);
    const result = await updateDecoyStatus(resourceItem.id, nextActive);
    if (result.ok && result.data) {
      setResources((prev) =>
        prev.map((item) => (item.id === resourceItem.id ? result.data : item))
      );
      setSelectedResource(result.data);
      setToggleFeedback({ type: "success", text: result.message });
    } else {
      setToggleFeedback({ type: "warning", text: result.message });
    }
    setTogglingId(null);
  }

  if (loading) {
    return <LoadingIndicator message="Loading deception asset registry..." />;
  }

  const activeTotal = resources.filter((r) => r.active !== false).length;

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
        <IconLock size={15} style={{ flexShrink: 0, marginTop: "2px" }} />
        <div>
          <strong>Synthetic Deception Registry:</strong> All{" "}
          <strong>{resources.length}</strong> registered traps ({activeTotal}{" "}
          active) are non-executable fictional decoys inside an isolated local
          environment. None grant access to real systems or contain usable
          secrets.
        </div>
      </div>

      <section
        className="deception-summary-grid"
        aria-label="Synthetic resource categories"
      >
        {availableCategories.map((cat) => {
          const isActive = categoryFilter === cat;
          const count = categoryCounts[cat] || 0;
          return (
            <button
              key={cat}
              type="button"
              className={`deception-category-card ${isActive ? "active" : ""}`}
              onClick={() =>
                setCategoryFilter((prev) => (prev === cat ? "All" : cat))
              }
            >
              <div className="deception-cat-left">
                <div className="deception-cat-label">{cat}</div>
                <div className="deception-cat-note">
                  {isActive ? "Filter active — click to clear" : "Click to filter"}
                </div>
              </div>
              <div className="deception-cat-right">
                <span style={{ color: "var(--text-muted)", display: "inline-flex" }}>
                  {getCategoryIcon(cat)}
                </span>
                <div className={`deception-cat-count ${count === 0 ? "zero" : ""}`}>
                  {count}
                </div>
              </div>
            </button>
          );
        })}
      </section>

      <section className="card">
        <div className="card-header">
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
              <h2 className="card-title">Registered Decoy Assets</h2>
              {isSynthetic && <span className="demo-tag">Demonstration Data</span>}
            </div>
            <p className="card-subtitle">
              Inspect decoy credentials, canary files, admin facades, database traps, and internal APIs
            </p>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <span className="mono" style={{ color: "var(--text-muted)" }}>
              {filteredResources.length} / {resources.length} shown
            </span>
            <button type="button" className="btn btn-sm btn-ghost" onClick={loadResources}>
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
              placeholder="Search ID, name, identifier, location, or bound credential..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              aria-label="Search deception resources"
            />
          </div>

          <select
            className="select"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter by deception category"
          >
            {["All", ...availableCategories].map((category) => (
              <option key={category} value={category}>
                Category: {category}
              </option>
            ))}
          </select>

          <select
            className="select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by active status"
          >
            <option value="All">Status: All</option>
            <option value="Active">Status: Active</option>
            <option value="Inactive">Status: Inactive</option>
          </select>

          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => {
              setCategoryFilter("All");
              setStatusFilter("All");
              setSearchTerm("");
            }}
            disabled={
              categoryFilter === "All" &&
              statusFilter === "All" &&
              searchTerm.trim() === ""
            }
          >
            Clear Filters
          </button>
        </div>

        {resources.length === 0 ? (
          <div className="empty-state">
            <p style={{ margin: "0 0 10px", color: "var(--text-secondary)" }}>
              No synthetic deception resources are registered on the backend.
            </p>
            <button
              type="button"
              className="btn btn-sm btn-primary"
              onClick={loadResources}
            >
              Refresh Resources
            </button>
          </div>
        ) : filteredResources.length === 0 ? (
          <div className="empty-state">
            <p style={{ margin: "0 0 10px", color: "var(--text-secondary)" }}>
              No synthetic deception resources match your current filter.
            </p>
            <button
              type="button"
              className="btn btn-sm btn-primary"
              onClick={() => {
                setCategoryFilter("All");
                setStatusFilter("All");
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
                  <th>Name</th>
                  <th>Location / Endpoint</th>
                  <th>Triggers</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredResources.map((item) => {
                  const isSelected = selectedResource?.id === item.id;
                  const triggers = item.triggerCount;
                  return (
                    <tr
                      key={item.id}
                      className={`clickable-row ${
                        isSelected ? "selected-row" : ""
                      }`}
                      onClick={() => handleInspectResource(item)}
                      onKeyDown={(e) => handleRowKeyDown(e, item)}
                      tabIndex={0}
                      aria-selected={isSelected}
                    >
                      <td className="mono cell-nowrap">{item.id}</td>
                      <td className="cell-nowrap">
                        <span className="demo-tag">{item.category}</span>
                      </td>
                      <td style={{ fontWeight: 500 }}>{item.name}</td>
                      <td className="mono cell-ellipsis" title={item.location}>
                        {item.location}
                      </td>
                      <td className="cell-nowrap">
                        {triggers !== null ? (
                          <span
                            className={`trigger-chip ${triggers > 0 ? "hot" : ""}`}
                          >
                            {triggers}
                          </span>
                        ) : (
                          <span style={{ color: "var(--text-muted)" }}>—</span>
                        )}
                      </td>
                      <td className="cell-nowrap">
                        <span
                          className={`badge ${
                            getStatusBadgeTone(item.demonstrationStatus) ===
                            "Alert Triggered"
                              ? "status-failed"
                              : getStatusBadgeTone(item.demonstrationStatus) ===
                                "Inactive"
                              ? "status-neutral"
                              : "status-verified"
                          }`}
                        >
                          {item.demonstrationStatus}
                        </span>
                      </td>
                      <td className="cell-nowrap">
                        <button
                          type="button"
                          className={`btn btn-sm ${
                            isSelected ? "btn-primary" : "btn-ghost"
                          }`}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleInspectResource(item);
                          }}
                        >
                          {isSelected ? "Inspecting" : "Inspect"}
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
        <section
          ref={detailPanelRef}
          className="card detail-panel"
          aria-label="Selected deception resource details"
        >
          <div className="card-header">
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                <h2 className="card-title">
                  <span className="mono" style={{ color: "var(--accent-blue)" }}>
                    {selectedResource.id}
                  </span>
                  <span>— {selectedResource.name}</span>
                </h2>
                <span className="demo-tag">{selectedResource.category}</span>
                {selectedResource.classification && (
                  <span className="epistemic-tag observed">
                    {selectedResource.classification}
                  </span>
                )}
              </div>
              <p className="card-subtitle">
                Synthetic deception resource configuration, bindings, and live trigger telemetry
              </p>
            </div>
            <div style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
              <StatusBadge
                status={getStatusBadgeTone(selectedResource.demonstrationStatus)}
              />
              {selectedResource.id === "decoy-admin-portal-001" &&
                onOpenDecoyPortal && (
                  <button
                    type="button"
                    className="btn btn-sm btn-primary"
                    onClick={onOpenDecoyPortal}
                  >
                    Open Demo Portal
                  </button>
                )}
              {!isSynthetic && (
                <button
                  type="button"
                  className={`btn btn-sm ${
                    selectedResource.active ? "btn-danger" : "btn-emerald"
                  }`}
                  disabled={togglingId === selectedResource.id}
                  onClick={() => handleToggleActive(selectedResource)}
                >
                  {togglingId === selectedResource.id
                    ? "Updating..."
                    : selectedResource.active
                    ? "Deactivate Decoy"
                    : "Activate Decoy"}
                </button>
              )}
              <button
                type="button"
                className="btn btn-sm btn-ghost"
                onClick={() => setSelectedResource(null)}
              >
                Close
              </button>
            </div>
          </div>

          {toggleFeedback && (
            <div
              className={`notice-box ${toggleFeedback.type}`}
              style={{ marginBottom: "12px" }}
              role="status"
            >
              {toggleFeedback.text}
            </div>
          )}

          <div className="detail-grid" style={{ marginBottom: "10px" }}>
            <div className="detail-field">
              <div className="detail-label">Decoy Identifier</div>
              <div className="detail-value mono">
                {selectedResource.decoyIdentifier}
              </div>
            </div>
            <div className="detail-field">
              <div className="detail-label">Resource Type</div>
              <div className="detail-value mono">
                {selectedResource.resourceType}
              </div>
            </div>
            <div className="detail-field">
              <div className="detail-label">Planted Timestamp</div>
              <div className="detail-value mono">
                {formatUtcTimestamp(selectedResource.plantedAt)}
              </div>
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

          <div className="detail-field" style={{ marginBottom: "10px" }}>
            <div className="detail-label">Associated Location / Endpoint</div>
            <div className="detail-value mono">{selectedResource.location}</div>
          </div>

          {Array.isArray(selectedResource.boundCredentialIds) &&
            selectedResource.boundCredentialIds.length > 0 && (
              <div className="detail-field" style={{ marginBottom: "10px" }}>
                <div className="detail-label">
                  Bound Synthetic Decoy Credentials (Correlation Links)
                </div>
                <div className="detail-value mono" style={{ color: "#fcd34d" }}>
                  {selectedResource.boundCredentialIds.join(", ")}
                </div>
              </div>
            )}

          <div className="detail-field">
            <div className="detail-label">Deception Purpose &amp; Safety Scope</div>
            <div className="detail-value">{selectedResource.description}</div>
          </div>
        </section>
      )}
    </>
  );
}
