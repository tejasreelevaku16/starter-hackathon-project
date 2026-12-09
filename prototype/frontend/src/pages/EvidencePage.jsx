import React, { useEffect, useMemo, useState } from "react";
import StatusBadge from "../components/StatusBadge.jsx";
import LoadingIndicator from "../components/LoadingIndicator.jsx";
import ErrorMessage from "../components/ErrorMessage.jsx";
import { getEvidenceResults, verifyEvidenceRecord } from "../services/api.js";

export default function EvidencePage({ onSyntheticStatusChange }) {
  const [records, setRecords] = useState([]);
  const [sortOrder, setSortOrder] = useState("asc");
  const [selectedRecordId, setSelectedRecordId] = useState(null);
  const [backendCheckNotice, setBackendCheckNotice] = useState(null);
  const [checkingBackend, setCheckingBackend] = useState(false);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState(null);
  const [isSynthetic, setIsSynthetic] = useState(false);

  async function loadEvidence() {
    setLoading(true);
    setBackendCheckNotice(null);
    const result = await getEvidenceResults();
    const list = result.data || [];
    setRecords(list);
    setSelectedRecordId((prev) =>
      prev && list.some((r) => r.id === prev) ? prev : list[0]?.id || null
    );
    setIsSynthetic(Boolean(result.isSynthetic));
    onSyntheticStatusChange(Boolean(result.isSynthetic));
    setErrorMsg(result.error || null);
    setLoading(false);
  }

  useEffect(() => {
    loadEvidence();
  }, []);

  const chronologicalRecords = useMemo(() => {
    const copy = [...records];
    copy.sort((a, b) => {
      const timeA = a.eventTimestamp || a.checkedAt || a.id;
      const timeB = b.eventTimestamp || b.checkedAt || b.id;
      return timeA.localeCompare(timeB);
    });
    return copy;
  }, [records]);

  const displayedRecords = useMemo(() => {
    if (sortOrder === "desc") {
      return [...chronologicalRecords].reverse();
    }
    return chronologicalRecords;
  }, [chronologicalRecords, sortOrder]);

  function getChainLinkLabel(record) {
    if (
      !record.previousEventHash ||
      /^0+$/.test(record.previousEventHash)
    ) {
      return "Genesis anchor (0000...)";
    }
    const idx = chronologicalRecords.findIndex((r) => r.id === record.id);
    if (idx > 0) {
      const prior = chronologicalRecords[idx - 1];
      if (prior.sha256Hash === record.previousEventHash) {
        return `Matches ${prior.id} hash`;
      }
      return `Mismatch vs ${prior.id}`;
    }
    return "References prior chain record";
  }

  async function handleCheckBackendVerification(record) {
    setCheckingBackend(true);
    const targetId = record.rawEventId || record.relatedEventId || record.id;
    const response = await verifyEvidenceRecord(targetId);
    setBackendCheckNotice({
      verifiedByBackend: response.verifiedByBackend,
      message: response.message,
      recordId: record.id,
    });
    setCheckingBackend(false);
  }

  function handleRowKeyDown(e, recordId) {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      setSelectedRecordId(recordId);
      setBackendCheckNotice(null);
    }
  }

  if (loading) {
    return <LoadingIndicator message="Fetching evidence integrity records..." />;
  }

  const verifiedCount = records.filter(
    (item) => item.verificationStatus === "Verified"
  ).length;
  const failedCount = records.filter(
    (item) => item.verificationStatus === "Failed"
  ).length;

  const selectedRecord =
    records.find((item) => item.id === selectedRecordId) || null;

  return (
    <>
      {errorMsg && (
        <ErrorMessage
          message={errorMsg}
          onRetry={loadEvidence}
          variant="warning"
        />
      )}

      <div className="notice-box warning">
        <strong>Verification Scope — Mock vs. Backend Verification:</strong>{" "}
        This frontend does <strong>not</strong> fabricate or perform local
        cryptographic verification in the browser.{" "}
        {isSynthetic
          ? "Currently displaying MOCK DEMONSTRATION results because the backend evidence endpoint is offline or unavailable."
          : "Currently displaying SHA-256 hash-chain verification statuses reported by the backend API."}
      </div>

      <section className="card">
        <div className="card-header">
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
              <h2 className="card-title">Evidence Timeline & Integrity Chain</h2>
              {isSynthetic ? (
                <span className="demo-tag">Mock Demonstration Results</span>
              ) : (
                <span className="badge status-verified">Backend Reported</span>
              )}
            </div>
            <p className="card-subtitle">
              Chronological event hash chain ({verifiedCount} Verified, {failedCount} Failed) — click any row to open the evidence detail view
            </p>
          </div>

          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() =>
                setSortOrder((prev) => (prev === "asc" ? "desc" : "asc"))
              }
            >
              Order: {sortOrder === "asc" ? "Oldest -> Newest" : "Newest -> Oldest"}
            </button>
            <button
              type="button"
              className="btn btn-sm btn-primary"
              onClick={loadEvidence}
            >
              Refresh Results
            </button>
          </div>
        </div>

        {records.length === 0 ? (
          <div className="empty-state">
            <p style={{ color: "var(--text-secondary)", margin: 0 }}>
              No evidence verification records found.
            </p>
          </div>
        ) : (
          <div className="table-wrapper">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Timestamp</th>
                  <th>Evidence ID</th>
                  <th>Related Event</th>
                  <th>SHA-256 Hash</th>
                  <th>Previous-Event Hash</th>
                  <th>Verification Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {displayedRecords.map((record) => {
                  const isSelected = record.id === selectedRecordId;
                  const isMockRecord =
                    isSynthetic ||
                    record.verificationSource === "mock_demonstration";

                  return (
                    <tr
                      key={record.id}
                      className={`clickable-row ${
                        isSelected ? "selected-row" : ""
                      }`}
                      onClick={() => {
                        setSelectedRecordId(record.id);
                        setBackendCheckNotice(null);
                      }}
                      onKeyDown={(e) => handleRowKeyDown(e, record.id)}
                      tabIndex={0}
                      aria-selected={isSelected}
                    >
                      <td style={{ whiteSpace: "nowrap" }}>
                        {record.eventTimestamp || record.checkedAt}
                      </td>
                      <td className="mono">{record.id}</td>
                      <td>
                        <div className="mono">{record.relatedEventId}</div>
                        {record.eventType && (
                          <div style={{ fontSize: "11.5px", color: "var(--text-muted)" }}>
                            {record.eventType}
                          </div>
                        )}
                      </td>
                      <td className="mono" title={record.sha256Hash}>
                        {record.sha256Hash.slice(0, 16)}...
                      </td>
                      <td>
                        <div className="mono" title={record.previousEventHash}>
                          {record.previousEventHash.slice(0, 16)}...
                        </div>
                        <div style={{ fontSize: "11px", color: "var(--text-muted)" }}>
                          {getChainLinkLabel(record)}
                        </div>
                      </td>
                      <td>
                        <StatusBadge status={record.verificationStatus} />
                        <div style={{ fontSize: "11px", color: "var(--text-muted)", marginTop: "4px" }}>
                          {isMockRecord ? "Mock demo result" : "Backend verified"}
                        </div>
                        {record.failureReason && (
                          <div
                            style={{
                              fontSize: "11.5px",
                              color: "var(--color-critical)",
                              marginTop: "4px",
                            }}
                          >
                            {record.failureReason}
                          </div>
                        )}
                      </td>
                      <td>
                        <button
                          type="button"
                          className="btn btn-sm btn-primary"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedRecordId(record.id);
                            setBackendCheckNotice(null);
                          }}
                        >
                          {isSelected ? "Viewing" : "Inspect"}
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

      {selectedRecord && (
        <section className="card detail-panel" aria-label="Selected evidence details">
          <div className="card-header">
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                <h2 className="card-title">
                  Evidence Record: <span className="mono">{selectedRecord.id}</span>
                </h2>
                {isSynthetic ||
                selectedRecord.verificationSource === "mock_demonstration" ? (
                  <span className="demo-tag">Mock Demonstration Result</span>
                ) : (
                  <span className="badge status-verified">Backend Verification</span>
                )}
              </div>
              <p className="card-subtitle">
                Full hash values, chain reference, and verification origin for {selectedRecord.relatedEventId}
              </p>
            </div>
            <div style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
              <StatusBadge status={selectedRecord.verificationStatus} />
              <button
                type="button"
                className="btn btn-sm btn-primary"
                disabled={checkingBackend}
                onClick={() => handleCheckBackendVerification(selectedRecord)}
              >
                {checkingBackend ? "Checking..." : "Query Backend Verify"}
              </button>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setSelectedRecordId(null)}
              >
                Close Details
              </button>
            </div>
          </div>

          {backendCheckNotice && backendCheckNotice.recordId === selectedRecord.id && (
            <div
              className={`notice-box ${
                backendCheckNotice.verifiedByBackend ? "" : "warning"
              }`}
              style={{ marginBottom: "12px" }}
              role="status"
            >
              {backendCheckNotice.message}
            </div>
          )}

          <div className="detail-grid" style={{ marginBottom: "12px" }}>
            <div className="detail-field">
              <div className="detail-label">Evidence ID</div>
              <div className="detail-value mono">{selectedRecord.id}</div>
            </div>
            <div className="detail-field">
              <div className="detail-label">Related Event ID</div>
              <div className="detail-value mono">{selectedRecord.relatedEventId}</div>
            </div>
            <div className="detail-field">
              <div className="detail-label">Event Timestamp</div>
              <div className="detail-value">
                {selectedRecord.eventTimestamp || "Not recorded"}
              </div>
            </div>
            <div className="detail-field">
              <div className="detail-label">Verification Origin</div>
              <div className="detail-value">
                {isSynthetic ||
                selectedRecord.verificationSource === "mock_demonstration"
                  ? "Mock Demonstration Data (Unverified Locally)"
                  : "Backend Verification Service"}
              </div>
            </div>
          </div>

          {selectedRecord.targetResource && (
            <div className="detail-field" style={{ marginBottom: "12px" }}>
              <div className="detail-label">Associated Target Resource</div>
              <div className="detail-value mono">
                {selectedRecord.eventType ? `${selectedRecord.eventType} — ` : ""}
                {selectedRecord.targetResource}
              </div>
            </div>
          )}

          <div className="detail-field" style={{ marginBottom: "12px" }}>
            <div className="detail-label">SHA-256 Hash</div>
            <div className="detail-value mono hash-full">
              {selectedRecord.sha256Hash}
            </div>
          </div>

          <div className="detail-field" style={{ marginBottom: "12px" }}>
            <div className="detail-label">
              Previous-Event Hash Reference ({getChainLinkLabel(selectedRecord)})
            </div>
            <div className="detail-value mono hash-full">
              {selectedRecord.previousEventHash}
            </div>
          </div>

          <div className="detail-grid">
            <div className="detail-field">
              <div className="detail-label">Status Checked At</div>
              <div className="detail-value">{selectedRecord.checkedAt}</div>
            </div>
            <div className="detail-field">
              <div className="detail-label">Integrity Note</div>
              <div className="detail-value">
                {selectedRecord.failureReason ||
                  (isSynthetic ||
                  selectedRecord.verificationSource === "mock_demonstration"
                    ? "Sample verified entry for demonstration purposes only."
                    : "Backend hash-chain check reported valid.")}
              </div>
            </div>
          </div>
        </section>
      )}
    </>
  );
}
