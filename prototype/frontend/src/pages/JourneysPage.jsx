import React, { useEffect, useState } from "react";
import LoadingIndicator from "../components/LoadingIndicator.jsx";
import ErrorMessage from "../components/ErrorMessage.jsx";
import { getCredentialJourneys } from "../services/api.js";

const EPISTEMIC_FILTERS = [
  { id: "all", label: "All Steps" },
  { id: "observed", label: "Observed Only" },
  { id: "inferred", label: "Inferred Only" },
];

export default function JourneysPage({ onSyntheticStatusChange }) {
  const [journeys, setJourneys] = useState([]);
  const [selectedJourneyId, setSelectedJourneyId] = useState("");
  const [selectedStepNumber, setSelectedStepNumber] = useState(1);
  const [epistemicFilter, setEpistemicFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState(null);
  const [isSynthetic, setIsSynthetic] = useState(false);

  async function loadJourneys() {
    setLoading(true);
    const result = await getCredentialJourneys();
    const list = result.data || [];
    setJourneys(list);
    const firstJourney = list[0];
    setSelectedJourneyId(firstJourney?.id || "");
    setSelectedStepNumber(firstJourney?.steps?.[0]?.stepNumber || 1);
    setIsSynthetic(Boolean(result.isSynthetic));
    onSyntheticStatusChange(Boolean(result.isSynthetic));
    setErrorMsg(result.error || null);
    setLoading(false);
  }

  useEffect(() => {
    loadJourneys();
  }, []);

  function handleSelectJourney(journeyId) {
    setSelectedJourneyId(journeyId);
    const matched = journeys.find((j) => j.id === journeyId);
    setSelectedStepNumber(matched?.steps?.[0]?.stepNumber || 1);
    setEpistemicFilter("all");
  }

  if (loading) {
    return <LoadingIndicator message="Loading credential journeys..." />;
  }

  const activeJourney =
    journeys.find((item) => item.id === selectedJourneyId) || journeys[0];

  const allSteps = activeJourney?.steps || [];
  const visibleSteps = allSteps.filter((step) => {
    if (epistemicFilter === "all") return true;
    return step.kind === epistemicFilter;
  });

  const selectedStep =
    allSteps.find((s) => s.stepNumber === selectedStepNumber) ||
    visibleSteps[0] ||
    allSteps[0] ||
    null;

  const selectedIndex = allSteps.findIndex(
    (s) => s.stepNumber === selectedStep?.stepNumber
  );
  const prevStep = selectedIndex > 0 ? allSteps[selectedIndex - 1] : null;
  const nextStep =
    selectedIndex >= 0 && selectedIndex < allSteps.length - 1
      ? allSteps[selectedIndex + 1]
      : null;

  return (
    <>
      {errorMsg && (
        <ErrorMessage
          message={errorMsg}
          onRetry={loadJourneys}
          variant="warning"
        />
      )}

      <div className="notice-box">
        <strong>Analyst Guidance — Observed vs. Inferred Evidence:</strong>{" "}
        Observing file access on a canary resource does <strong>not</strong>{" "}
        prove credential extraction. Solid nodes marked{" "}
        <span className="epistemic-tag observed">Observed</span> represent
        directly logged telemetry, while dashed nodes marked{" "}
        <span className="epistemic-tag inferred">Inferred</span> represent
        rule-based correlation hypotheses for analyst verification.
      </div>

      <section className="card">
        <div className="card-header">
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
              <h2 className="card-title">Interactive Credential Journey Visualization</h2>
              {isSynthetic && <span className="demo-tag">Demonstration Data</span>}
            </div>
            <p className="card-subtitle">
              Select a decoy credential journey and click any node to inspect events, timestamps, resources, and event relationships
            </p>
          </div>

          {journeys.length > 0 && (
            <select
              className="select"
              value={selectedJourneyId}
              onChange={(e) => handleSelectJourney(e.target.value)}
              aria-label="Select credential journey"
            >
              {journeys.map((journey) => (
                <option key={journey.id} value={journey.id}>
                  {journey.id} — {journey.credentialLabel}
                </option>
              ))}
            </select>
          )}
        </div>

        {journeys.length > 1 && (
          <div className="journey-selector-grid" style={{ marginBottom: "16px" }}>
            {journeys.map((journey) => {
              const isActive = journey.id === activeJourney?.id;
              return (
                <button
                  key={journey.id}
                  type="button"
                  className={`journey-selector-card ${isActive ? "active" : ""}`}
                  onClick={() => handleSelectJourney(journey.id)}
                >
                  <div className="journey-selector-top">
                    <span className="mono" style={{ color: "var(--accent-cyan)" }}>
                      {journey.id}
                    </span>
                    <span className="mono" style={{ fontSize: "11.5px", color: "var(--text-muted)" }}>
                      {journey.steps.length} steps
                    </span>
                  </div>
                  <div className="journey-selector-title">{journey.credentialLabel}</div>
                  <div className="journey-selector-meta">
                    Incident: <span className="mono">{journey.relatedIncidentId}</span> • IP:{" "}
                    <span className="mono">{journey.sourceIp}</span>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {!activeJourney ? (
          <div className="empty-state">
            <p style={{ color: "var(--text-secondary)", margin: 0 }}>
              No credential journeys available.
            </p>
          </div>
        ) : (
          <>
            <div className="detail-grid" style={{ marginBottom: "16px" }}>
              <div className="detail-field">
                <div className="detail-label">Journey ID</div>
                <div className="detail-value mono">{activeJourney.id}</div>
              </div>
              <div className="detail-field">
                <div className="detail-label">Synthetic Decoy Credential</div>
                <div className="detail-value">
                  {activeJourney.credentialLabel}
                </div>
              </div>
              <div className="detail-field">
                <div className="detail-label">Related Incident</div>
                <div className="detail-value mono">
                  {activeJourney.relatedIncidentId}
                </div>
              </div>
              <div className="detail-field">
                <div className="detail-label">Observed Source IP</div>
                <div className="detail-value mono">{activeJourney.sourceIp}</div>
              </div>
            </div>

            <div className="journey-filter-row">
              <span style={{ fontSize: "12.5px", color: "var(--text-secondary)" }}>
                Filter Journey Nodes:
              </span>
              <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                {EPISTEMIC_FILTERS.map((filterOpt) => (
                  <button
                    key={filterOpt.id}
                    type="button"
                    className={`btn btn-sm ${
                      epistemicFilter === filterOpt.id ? "btn-primary" : ""
                    }`}
                    onClick={() => setEpistemicFilter(filterOpt.id)}
                  >
                    {filterOpt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="journey-flow" role="list" aria-label="Credential journey flow">
              {visibleSteps.map((step, index) => {
                const isInferred = step.kind === "inferred";
                const isSelected = selectedStep?.stepNumber === step.stepNumber;
                const hasConnector = index < visibleSteps.length - 1;
                const nextVisible = hasConnector ? visibleSteps[index + 1] : null;
                const connectorInferred =
                  isInferred || nextVisible?.kind === "inferred";

                return (
                  <React.Fragment key={step.stepNumber}>
                    <button
                      type="button"
                      role="listitem"
                      className={`journey-node ${isInferred ? "inferred" : "observed"} ${
                        isSelected ? "selected" : ""
                      }`}
                      onClick={() => setSelectedStepNumber(step.stepNumber)}
                      aria-pressed={isSelected}
                    >
                      <div className="journey-node-top">
                        <span className="mono" style={{ fontSize: "11.5px", color: "var(--accent-cyan)" }}>
                          Step {step.stepNumber}
                        </span>
                        <span
                          className={`epistemic-tag ${
                            isInferred ? "inferred" : "observed"
                          }`}
                        >
                          {isInferred ? "Inferred" : "Observed"}
                        </span>
                      </div>
                      <div className="journey-node-title">{step.title}</div>
                      <div className="journey-node-meta mono">
                        {step.eventId || "N/A"}
                      </div>
                      <div className="journey-node-time">{step.timestamp}</div>
                      <div className="journey-node-resource mono">
                        {step.resourceName || step.resource}
                      </div>
                    </button>

                    {hasConnector && (
                      <div
                        className={`journey-connector ${
                          connectorInferred ? "inferred" : "observed"
                        }`}
                        aria-hidden="true"
                      >
                        <div className="journey-connector-line" />
                        <span className="journey-connector-label">
                          {connectorInferred ? "Inferred Link" : "Observed Next"}
                        </span>
                      </div>
                    )}
                  </React.Fragment>
                );
              })}
            </div>
          </>
        )}
      </section>

      {selectedStep && (
        <section className="card detail-panel" aria-label="Selected journey step details">
          <div className="card-header">
            <div>
              <h2 className="card-title">
                Step {selectedStep.stepNumber}: {selectedStep.title}
              </h2>
              <p className="card-subtitle">
                Relationship & telemetry details for selected journey node
              </p>
            </div>
            <span
              className={`epistemic-tag ${
                selectedStep.kind === "inferred" ? "inferred" : "observed"
              }`}
            >
              {selectedStep.kind === "inferred"
                ? "Inferred Relationship"
                : "Observed Event"}
            </span>
          </div>

          <div className="detail-grid" style={{ marginBottom: "12px" }}>
            <div className="detail-field">
              <div className="detail-label">Event / Correlation Identifier</div>
              <div className="detail-value mono">
                {selectedStep.eventId || "Not assigned"}
              </div>
            </div>
            <div className="detail-field">
              <div className="detail-label">Timestamp</div>
              <div className="detail-value">{selectedStep.timestamp}</div>
            </div>
            <div className="detail-field">
              <div className="detail-label">Resource Name</div>
              <div className="detail-value mono">
                {selectedStep.resourceName || selectedStep.resource}
              </div>
            </div>
            <div className="detail-field">
              <div className="detail-label">Relationship Classification</div>
              <div className="detail-value">
                {selectedStep.relationshipLabel ||
                  (selectedStep.kind === "inferred"
                    ? "Inferred Correlation"
                    : "Direct Telemetry")}
              </div>
            </div>
          </div>

          <div className="detail-field" style={{ marginBottom: "12px" }}>
            <div className="detail-label">Event Relationships</div>
            <div className="detail-value">
              {prevStep ? (
                <span>
                  Preceded by <strong className="mono">{prevStep.eventId || `Step ${prevStep.stepNumber}`}</strong> ({prevStep.title})
                </span>
              ) : (
                <span>Initial step in journey</span>
              )}
              {"  ->  "}
              <strong className="mono">{selectedStep.eventId || `Step ${selectedStep.stepNumber}`}</strong>
              {nextStep ? (
                <span>
                  {"  ->  "}Followed by <strong className="mono">{nextStep.eventId || `Step ${nextStep.stepNumber}`}</strong> ({selectedStep.relationshipToNext || nextStep.title})
                </span>
              ) : (
                <span> (Latest correlated stage)</span>
              )}
            </div>
          </div>

          <div className="detail-field">
            <div className="detail-label">Observation & Correlation Detail</div>
            <div className="detail-value">{selectedStep.description}</div>
          </div>
        </section>
      )}
    </>
  );
}
