import React, { useEffect, useState } from "react";
import LoadingIndicator from "../components/LoadingIndicator.jsx";
import ErrorMessage from "../components/ErrorMessage.jsx";
import { getCredentialJourneys } from "../services/api.js";

export default function JourneysPage({ onSyntheticStatusChange }) {
  const [journeys, setJourneys] = useState([]);
  const [selectedJourneyId, setSelectedJourneyId] = useState("");
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState(null);

  async function loadJourneys() {
    setLoading(true);
    const result = await getCredentialJourneys();
    const list = result.data || [];
    setJourneys(list);
    setSelectedJourneyId(list[0]?.id || "");
    onSyntheticStatusChange(result.isSynthetic);
    setErrorMsg(result.error || null);
    setLoading(false);
  }

  useEffect(() => {
    loadJourneys();
  }, []);

  if (loading) {
    return <LoadingIndicator message="Loading credential journeys..." />;
  }

  const activeJourney =
    journeys.find((item) => item.id === selectedJourneyId) || journeys[0];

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
        Reading a synthetic config file does <strong>not</strong> by itself
        prove credential theft. Below, solid cards marked{" "}
        <span className="epistemic-tag observed">Observed</span> represent
        directly logged events, while dashed cards marked{" "}
        <span className="epistemic-tag inferred">Inferred</span> represent
        rule-based correlation hypotheses for analyst investigation.
      </div>

      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Credential Journey Reconstruction</h2>
            <p className="card-subtitle">
              Timeline connecting synthetic decoy planting, file telemetry, decoy
              usage, and incident triage
            </p>
          </div>

          {journeys.length > 0 && (
            <select
              className="select"
              value={selectedJourneyId}
              onChange={(e) => setSelectedJourneyId(e.target.value)}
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

        {!activeJourney ? (
          <p style={{ color: "var(--text-secondary)", margin: 0 }}>
            No credential journeys available.
          </p>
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

            <div className="journey-timeline">
              {activeJourney.steps.map((step) => {
                const isInferred = step.kind === "inferred";
                return (
                  <div
                    key={step.stepNumber}
                    className={`journey-step ${isInferred ? "inferred" : ""}`}
                  >
                    <div className="journey-step-header">
                      <span className="journey-step-title">
                        Step {step.stepNumber}: {step.title}
                      </span>
                      <span
                        className={`epistemic-tag ${
                          isInferred ? "inferred" : "observed"
                        }`}
                      >
                        {isInferred ? "Inferred Relationship" : "Observed Event"}
                      </span>
                    </div>

                    <div
                      style={{
                        fontSize: "12px",
                        color: "var(--text-secondary)",
                        marginBottom: "6px",
                      }}
                    >
                      <span>{step.timestamp}</span> •{" "}
                      <span className="mono">{step.resource}</span>
                    </div>

                    <p style={{ margin: 0, color: "var(--text-primary)" }}>
                      {step.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </section>
    </>
  );
}
