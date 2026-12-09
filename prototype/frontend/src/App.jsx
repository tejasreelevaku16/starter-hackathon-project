import React, { useEffect, useState } from "react";
import Sidebar from "./components/Sidebar.jsx";
import Navbar from "./components/Navbar.jsx";
import DashboardPage from "./pages/DashboardPage.jsx";
import EventsPage from "./pages/EventsPage.jsx";
import IncidentsPage from "./pages/IncidentsPage.jsx";
import JourneysPage from "./pages/JourneysPage.jsx";
import EvidencePage from "./pages/EvidencePage.jsx";
import DeceptionPage from "./pages/DeceptionPage.jsx";
import { checkBackendHealth } from "./services/api.js";

const PAGE_TITLES = {
  dashboard: "SOC Dashboard",
  events: "Security Events",
  incidents: "Incidents",
  journeys: "Credential Journeys",
  evidence: "Evidence Verification",
  deception: "Deception Environment",
};

export default function App() {
  const [activePage, setActivePage] = useState("dashboard");
  const [selectedEventIdFromDashboard, setSelectedEventIdFromDashboard] =
    useState(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isSyntheticData, setIsSyntheticData] = useState(true);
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
  }, []);

  function handleOpenEventFromDashboard(eventId) {
    setSelectedEventIdFromDashboard(eventId);
    setActivePage("events");
  }

  function renderActivePage() {
    switch (activePage) {
      case "dashboard":
        return (
          <DashboardPage
            onNavigate={setActivePage}
            onSelectEventForDetail={handleOpenEventFromDashboard}
            onSyntheticStatusChange={setIsSyntheticData}
          />
        );
      case "events":
        return (
          <EventsPage
            onSyntheticStatusChange={setIsSyntheticData}
            initialSelectedEventId={selectedEventIdFromDashboard}
            onClearInitialSelection={() => setSelectedEventIdFromDashboard(null)}
          />
        );
      case "incidents":
        return <IncidentsPage onSyntheticStatusChange={setIsSyntheticData} />;
      case "journeys":
        return <JourneysPage onSyntheticStatusChange={setIsSyntheticData} />;
      case "evidence":
        return <EvidencePage onSyntheticStatusChange={setIsSyntheticData} />;
      case "deception":
        return <DeceptionPage onSyntheticStatusChange={setIsSyntheticData} />;
      default:
        return (
          <DashboardPage
            onNavigate={setActivePage}
            onSelectEventForDetail={handleOpenEventFromDashboard}
            onSyntheticStatusChange={setIsSyntheticData}
          />
        );
    }
  }

  return (
    <div className="app-shell">
      <Sidebar
        activePage={activePage}
        onSelectPage={setActivePage}
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
      />

      <div className="main-area">
        <Navbar
          pageTitle={PAGE_TITLES[activePage] || "SOC Dashboard"}
          backendHealth={backendHealth}
          isSyntheticData={isSyntheticData}
          onToggleSidebar={() => setIsSidebarOpen((prev) => !prev)}
          onRefreshHealth={refreshHealth}
        />

        <main className="page-content">{renderActivePage()}</main>
      </div>
    </div>
  );
}
