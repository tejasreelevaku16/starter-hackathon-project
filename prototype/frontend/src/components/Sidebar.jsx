import React, { useEffect } from "react";
import {
  BrandLogoIcon,
  IconChevronLeft,
  IconChevronRight,
  IconClose,
  IconDashboard,
  IconDeception,
  IconEvents,
  IconEvidence,
  IconIncidents,
  IconJourney,
  IconLock,
} from "./Icons.jsx";

const NAV_SECTIONS = [
  {
    label: "Overview",
    items: [
      { id: "dashboard", label: "Dashboard", Icon: IconDashboard },
    ],
  },
  {
    label: "Telemetry",
    items: [
      { id: "deception", label: "Deception Env", Icon: IconDeception },
      { id: "events", label: "Security Events", Icon: IconEvents },
    ],
  },
  {
    label: "Investigation",
    items: [
      { id: "incidents", label: "Incidents", Icon: IconIncidents },
      { id: "journeys", label: "Journeys", Icon: IconJourney },
      { id: "evidence", label: "Evidence Vault", Icon: IconEvidence },
    ],
  },
];

export default function Sidebar({
  activePage,
  onSelectPage,
  isOpen,
  onClose,
  isCollapsed = false,
  onToggleCollapse,
}) {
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
      <aside
        className={`sidebar ${isOpen ? "open" : ""} ${isCollapsed ? "collapsed" : ""}`.trim()}
        aria-label="Main navigation"
      >
        <div className="sidebar-top-section">
          <div className="sidebar-header">
            <div className="sidebar-header-top">
              <div className="brand-group">
                <div className="brand-logo-wrap" aria-hidden="true">
                  <BrandLogoIcon size={19} />
                </div>
                {!isCollapsed && (
                  <div className="brand-text">
                    <span className="brand-title">Trust Labyrinth</span>
                    <span className="brand-subtitle">Deception SOC</span>
                  </div>
                )}
              </div>

              {onToggleCollapse && (
                <button
                  type="button"
                  className="sidebar-collapse-btn"
                  onClick={onToggleCollapse}
                  aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
                  title={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
                >
                  {isCollapsed ? (
                    <IconChevronRight size={14} />
                  ) : (
                    <IconChevronLeft size={14} />
                  )}
                </button>
              )}

              <button
                type="button"
                className="sidebar-close-btn"
                onClick={onClose}
                aria-label="Close navigation menu"
              >
                <IconClose size={14} />
              </button>
            </div>
          </div>

          <nav className="sidebar-nav">
            {NAV_SECTIONS.map((section) => (
              <div key={section.label} className="nav-section">
                <div className="nav-section-label">
                  {isCollapsed ? "•" : section.label}
                </div>
                {section.items.map(({ id, label, Icon }) => {
                  const isActive = activePage === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      className={`nav-item ${isActive ? "active" : ""}`}
                      onClick={() => handleNavClick(id)}
                      title={isCollapsed ? label : undefined}
                      aria-current={isActive ? "page" : undefined}
                    >
                      <span className="nav-item-icon">
                        <Icon size={16} />
                      </span>
                      {!isCollapsed && <span>{label}</span>}
                    </button>
                  );
                })}
              </div>
            ))}
          </nav>
        </div>

        <div className="sidebar-footer">
          <div className="sidebar-footer-badge" title="Isolated local synthetic environment">
            <IconLock size={13} />
            {!isCollapsed && <span>Isolated Demo Mode</span>}
          </div>
          {!isCollapsed && (
            <div className="sidebar-footer-meta">
              Deterministic rule engine • SHA-256 hash chain
            </div>
          )}
        </div>
      </aside>
    </>
  );
}
