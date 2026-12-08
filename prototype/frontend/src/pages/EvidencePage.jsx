import React, { useEffect, useState } from "react";
import StatusBadge from "../components/StatusBadge.jsx";
import LoadingIndicator from "../components/LoadingIndicator.jsx";
import ErrorMessage from "../components/ErrorMessage.jsx";
import { getEvidenceResults } from "../services/api.js";

export default function EvidencePage({ onSyntheticStatusChange }) {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState(null);
  const [isSynthetic, setIsSynthetic] = useState(false);

  async function loadEvidence() {
    setLoading(true);
    const result = await getEvidenceResults();
    setRecords(result.data || []);
    setIsSynthetic(result.isSynthetic);
    onSyntheticStatusChange(result.isSynthetic);
    setErrorMsg(result.error || null);
    setLoading(false);
  }

  useEffect(() => {
    loadEvidence();
  }, []);

  if (loading) {
    return <LoadingIndicator message="Fetching evidence integrity records..." />;
  }

  const verifiedCount = records.filter(
    (item) => item.verificationStatus === "Verified"
  ).length;
  const failedCount = records.filter(
    (item) => item.verificationStatus === "Failed"
  ).length;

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
        <strong>Verification Scope:</strong> This frontend does{" "}
        <strong>not</strong> perform cryptographic verification in the browser.
        The status badges below display{" "}
        {isSynthetic
          ? "synthetic sample verification results while the backend is offline."
          : "SHA-256 hash-chain verification results returned by the backend."}
      </div>

      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Evidence Integrity Verification</h2>
            <p className="card-subtitle">
              Backend-reported SHA-256 hash chain for logged security events (
              {verifiedCount} Verified, {failedCount} Failed)
            </p>
          </div>

          <button
            type="button"
            className="btn btn-primary"
            onClick={loadEvidence}
          >
            Refresh Backend Results
          </button>
        </div>

        {records.length === 0 ? (
          <p style={{ color: "var(--text-secondary)", margin: 0 }}>
            No evidence verification records found.
          </p>
        ) : (
          <div className="table-wrapper">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Evidence ID</th>
                  <th>Related Event</th>
                  <th>SHA-256 Hash</th>
                  <th>Previous Event Hash</th>
                  <th>Verification Status</th>
                </tr>
              </thead>
              <tbody>
                {records.map((record) => (
                  <tr key={record.id}>
                    <td className="mono">{record.id}</td>
                    <td className="mono">{record.relatedEventId}</td>
                    <td className="mono" title={record.sha256Hash}>
                      {record.sha256Hash.slice(0, 18)}...
                    </td>
                    <td className="mono" title={record.previousEventHash}>
                      {record.previousEventHash.slice(0, 18)}...
                    </td>
                    <td>
                      <StatusBadge status={record.verificationStatus} />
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
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
