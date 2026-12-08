import React from "react";

export default function Navbar({
  pageTitle,
  backendHealth,
  isSyntheticData,
  onToggleSidebar,
  onRefreshHealth,
}) {
  return (
    <header className="navbar">
      <div className="navbar-left">
        <button
          type="button"
          className="menu-toggle-btn"
          onClick={onToggleSidebar}
          aria-label="Toggle navigation menu"
        >
          Menu
        </button>
        <h1 className="navbar-title">{pageTitle}</h1>
      </div>

      <div className="navbar-right">
        {isSyntheticData && (
          <span className="synthetic-pill" title="Backend offline: showing synthetic sample data">
            Synthetic Sample Data
          </span>
        )}

        <div className="health-pill" title={backendHealth.statusText}>
          <span
            className={`health-dot ${backendHealth.healthy ? "online" : "offline"}`}
            aria-hidden="true"
          />
          <span>{backendHealth.statusText}</span>
        </div>

        <button
          type="button"
          className="btn btn-sm"
          onClick={onRefreshHealth}
        >
          Check Backend
        </button>
      </div>
    </header>
  );
}
