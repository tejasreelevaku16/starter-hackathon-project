import React from "react";
import { IconMenu, IconRefresh } from "./Icons.jsx";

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
          <IconMenu size={16} />
          <span>Menu</span>
        </button>

        <div className="navbar-title-group">
          <span className="navbar-kicker">Trust Labyrinth Console</span>
          <h1 className="navbar-title">{pageTitle}</h1>
        </div>
      </div>

      <div className="navbar-right">
        {isSyntheticData && (
          <span
            className="synthetic-pill"
            title="Backend offline: showing synthetic sample data"
          >
            Demo Fallback Data
          </span>
        )}

        <div
          className={`health-pill ${backendHealth.healthy ? "online" : ""}`}
          title={backendHealth.statusText}
        >
          <span
            className={`health-dot ${backendHealth.healthy ? "online" : "offline"}`}
            aria-hidden="true"
          />
          <span>{backendHealth.statusText}</span>
        </div>

        <button
          type="button"
          className="btn btn-sm btn-ghost"
          onClick={onRefreshHealth}
          title="Re-check local backend connectivity"
        >
          <IconRefresh size={13} />
          <span>Check Backend</span>
        </button>
      </div>
    </header>
  );
}
