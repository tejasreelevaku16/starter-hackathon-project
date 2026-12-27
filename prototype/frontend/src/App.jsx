import React, { useEffect, useState } from "react";
import Sidebar from "./components/Sidebar.jsx";
import Navbar from "./components/Navbar.jsx";
import DashboardPage from "./pages/DashboardPage.jsx";
import EventsPage from "./pages/EventsPage.jsx";
import IncidentsPage from "./pages/IncidentsPage.jsx";
import JourneysPage from "./pages/JourneysPage.jsx";
import EvidencePage from "./pages/EvidencePage.jsx";
import DeceptionPage from "./pages/DeceptionPage.jsx";
import DecoyAdminPortalPage from "./pages/DecoyAdminPortalPage.jsx";
import { checkBackendHealth } from "./services/api.js";

const DECOY_PORTAL_PATH = "/synthetic-admin/billing-console";

const PAGE_TITLES = {
  dashboard: "SOC Dashboard",
  events: "Security Events",
  incidents: "Incident Investigation",
  journeys: "Credential Journeys",
  evidence: "Evidence Vault",
  deception: "Deception Environment",
};

const SIDEBAR_PREF_KEY = "tl_sidebar_collapsed";

function isPortalUrl() {
  try {
    return (
      window.location.pathname === DECOY_PORTAL_PATH ||
      window.location.hash === `#${DECOY_PORTAL_PATH}`
    );
  } catch {
    return false;
  }
}

export default function App() {
  const [activePage, setActivePage] = useState(() =>
    isPortalUrl() ? "decoy-admin-portal" : "dashboard"
  );
  const [selectedEventIdFromDashboard, setSelectedEventIdFromDashboard] =
    useState(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(() => {
    try {
      return window.localStorage.getItem(SIDEBAR_PREF_KEY) === "1";
    } catch {
      return false;
    }
  });
  const [isSyntheticData, setIsSyntheticData] = useState(false);
  const [portalCapturedCount, setPortalCapturedCount] = useState(0);
  const [dataRefreshKey, setDataRefreshKey] = useState(0);
  const [backendHealth, setBackendHealth] = useState({
    healthy: false,
    statusText: "Checking backend...",
  });

  async function refreshHealth() {
    setBackendHealth({ healthy: false, statusText: "Checking backend..." });
    const result = await checkBackendHealth();
    setBackendHealth(result);
  }

  useEffect(() => {
    refreshHealth();
    function handlePopState() {
      if (isPortalUrl()) {
        setActivePage("decoy-admin-portal");
      } else {
        setActivePage((prev) =>
          prev === "decoy-admin-portal" ? "deception" : prev
        );
        setDataRefreshKey((k) => k + 1);
        refreshHealth();
      }
    }
    window.addEventListener("popstate", handlePopState);
    return () => {
      window.removeEventListener("popstate", handlePopState);
    };
  }, []);

  function handlePortalEventRecorded() {
    setPortalCapturedCount((count) => count + 1);
  }

  function handleOpenDecoyPortal() {
    try {
      window.history.pushState({}, "", DECOY_PORTAL_PATH);
    } catch {
      // Ignore history API restrictions.
    }
    setActivePage("decoy-admin-portal");
  }

  function handleReturnFromPortal() {
    try {
      window.history.pushState({}, "", "/");
    } catch {
      // Ignore history API restrictions.
    }
    setDataRefreshKey((k) => k + 1);
    setActivePage("deception");
    refreshHealth();
  }

  function handleNavigate(pageId) {
    setActivePage(pageId);
    if (pageId === "events" || pageId === "incidents") {
      setPortalCapturedCount(0);
    }
  }

  function handleToggleCollapse() {
    setIsSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SIDEBAR_PREF_KEY, next ? "1" : "0");
      } catch {
        // Ignore storage errors in restricted contexts.
      }
      return next;
    });
  }

  function handleOpenEventFromDashboard(eventId) {
    setSelectedEventIdFromDashboard(eventId);
    setActivePage("events");
  }

  function renderActivePage() {
    switch (activePage) {
      case "dashboard":
        return (
          <DashboardPage
            key={`dashboard-${dataRefreshKey}`}
            onNavigate={handleNavigate}
            onSelectEventForDetail={handleOpenEventFromDashboard}
            onSyntheticStatusChange={setIsSyntheticData}
          />
        );
      case "events":
        return (
          <EventsPage
            key={`events-${dataRefreshKey}`}
            onSyntheticStatusChange={setIsSyntheticData}
            initialSelectedEventId={selectedEventIdFromDashboard}
            onClearInitialSelection={() => setSelectedEventIdFromDashboard(null)}
          />
        );
      case "incidents":
        return (
          <IncidentsPage
            key={`incidents-${dataRefreshKey}`}
            onSyntheticStatusChange={setIsSyntheticData}
          />
        );
      case "journeys":
        return (
          <JourneysPage
            key={`journeys-${dataRefreshKey}`}
            onSyntheticStatusChange={setIsSyntheticData}
          />
        );
      case "evidence":
        return (
          <EvidencePage
            key={`evidence-${dataRefreshKey}`}
            onSyntheticStatusChange={setIsSyntheticData}
          />
        );
      case "deception":
        return (
          <DeceptionPage
            key={`deception-${dataRefreshKey}`}
            onSyntheticStatusChange={setIsSyntheticData}
            onOpenDecoyPortal={handleOpenDecoyPortal}
          />
        );
      default:
        return (
          <DashboardPage
            key={`dashboard-${dataRefreshKey}`}
            onNavigate={handleNavigate}
            onSelectEventForDetail={handleOpenEventFromDashboard}
            onSyntheticStatusChange={setIsSyntheticData}
          />
        );
    }
  }

  if (activePage === "decoy-admin-portal") {
    return (
      <DecoyAdminPortalPage
        onReturnToConsole={handleReturnFromPortal}
        onEventRecorded={handlePortalEventRecorded}
      />
    );
  }

  return (
    <div className="app-shell">
      <Sidebar
        activePage={activePage}
        onSelectPage={handleNavigate}
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
        isCollapsed={isSidebarCollapsed}
        onToggleCollapse={handleToggleCollapse}
      />

      <div className="main-area">
        <Navbar
          pageTitle={PAGE_TITLES[activePage] || "SOC Dashboard"}
          backendHealth={backendHealth}
          isSyntheticData={isSyntheticData}
          onToggleSidebar={() => setIsSidebarOpen((prev) => !prev)}
          onRefreshHealth={() => {
            refreshHealth();
            setDataRefreshKey((k) => k + 1);
          }}
        />

        <main className="page-content">
          {portalCapturedCount > 0 && (
            <div
              className="notice-box success"
              role="status"
              style={{
                alignItems: "center",
                justifyContent: "space-between",
                flexWrap: "wrap",
              }}
            >
              <div>
                <strong>
                  {portalCapturedCount} new decoy portal login attempt
                  {portalCapturedCount === 1 ? "" : "s"} captured
                </strong>{" "}
                — persisted to SQLite and evaluated by the detection engine.
              </div>
              <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                <button
                  type="button"
                  className="btn btn-sm btn-primary"
                  onClick={() => handleNavigate("events")}
                >
                  View Events
                </button>
                <button
                  type="button"
                  className="btn btn-sm btn-emerald"
                  onClick={() => handleNavigate("incidents")}
                >
                  View Incidents
                </button>
                <button
                  type="button"
                  className="btn btn-sm btn-ghost"
                  onClick={() => setPortalCapturedCount(0)}
                >
                  Dismiss
                </button>
              </div>
            </div>
          )}
          {renderActivePage()}
        </main>
      </div>
    </div>
  );
}
