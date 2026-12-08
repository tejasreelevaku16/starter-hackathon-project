import React from "react";

const NAV_ITEMS = [
  { id: "dashboard", label: "Dashboard" },
  { id: "events", label: "Events" },
  { id: "incidents", label: "Incidents" },
  { id: "journeys", label: "Credential Journeys" },
  { id: "evidence", label: "Evidence" },
];

export default function Sidebar({ activePage, onSelectPage, isOpen, onClose }) {
  function handleNavClick(pageId) {
    onSelectPage(pageId);
    onClose();
  }

  return (
    <>
      <div
        className={`sidebar-backdrop ${isOpen ? "open" : ""}`}
        onClick={onClose}
        aria-hidden="true"
      />
      <aside className={`sidebar ${isOpen ? "open" : ""}`} aria-label="Main navigation">
        <div>
          <div className="sidebar-header">
            <div className="brand-title">
              <span className="brand-mark" aria-hidden="true" />
              <span>Trust Labyrinth</span>
            </div>
            <p className="brand-subtitle">Deception SOC Console</p>
          </div>

          <nav className="sidebar-nav">
            {NAV_ITEMS.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`nav-item ${activePage === item.id ? "active" : ""}`}
                onClick={() => handleNavClick(item.id)}
              >
                <span>{item.label}</span>
              </button>
            ))}
          </nav>
        </div>

        <div className="sidebar-footer">
          <div>Rule-Based Detection UI</div>
          <div>Local Deception Environment</div>
        </div>
      </aside>
    </>
  );
}
