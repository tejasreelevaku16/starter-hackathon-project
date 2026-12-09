import React, { useEffect } from "react";

const NAV_ITEMS = [
  { id: "dashboard", label: "Dashboard" },
  { id: "events", label: "Events" },
  { id: "incidents", label: "Incidents" },
  { id: "journeys", label: "Credential Journeys" },
  { id: "evidence", label: "Evidence" },
  { id: "deception", label: "Deception Environment" },
];

export default function Sidebar({ activePage, onSelectPage, isOpen, onClose }) {
  useEffect(() => {
    if (!isOpen) return undefined;
    function handleKeyDown(e) {
      if (e.key === "Escape") {
        onClose();
      }
    }
    document.addEventListener("keydown", handleKeyDown, true);
    return () => document.removeEventListener("keydown", handleKeyDown, true);
  }, [isOpen, onClose]);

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
            <div className="sidebar-header-top">
              <div className="brand-title">
                <span className="brand-mark" aria-hidden="true" />
                <span>Trust Labyrinth</span>
              </div>
              <button
                type="button"
                className="sidebar-close-btn"
                onClick={onClose}
                aria-label="Close navigation menu"
              >
                Close
              </button>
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
