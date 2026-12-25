import React, { useEffect, useMemo, useRef, useState } from "react";
import StatusBadge from "../components/StatusBadge.jsx";
import LoadingIndicator from "../components/LoadingIndicator.jsx";
import ErrorMessage from "../components/ErrorMessage.jsx";
import {
  IconCopy,
  IconDownload,
  IconEvidence,
  IconRefresh,
} from "../components/Icons.jsx";
import {
  formatUtcTimestamp,
  getEvidenceManifest,
  getEvidenceResults,
  verifyEvidenceRecord,
} from "../services/api.js";

function downloadJson(filename, data) {
  const blob = new Blob([JSON.stringify(data, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export default function EvidencePage({ onSyntheticStatusChange }) {
  const [records, setRecords] = useState([]);
  const [manifest, setManifest] = useState(null);
  const [sortOrder, setSortOrder] = useState("asc");
  const [selectedRecordId, setSelectedRecordId] = useState(null);
  const [backendCheckNotice, setBackendCheckNotice] = useState(null);
  const [copiedKey, setCopiedKey] = useState(null);
  const [checkingBackend, setCheckingBackend] = useState(false);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState(null);
  const [isSynthetic, setIsSynthetic] = useState(false);
  const detailRef = useRef(null);

  async function loadEvidence() {
    setLoading(true);
    setBackendCheckNotice(null);
    const [result, manifestRes] = await Promise.all([
      getEvidenceResults(),
      getEvidenceManifest(),
    ]);
    const list = result.data || [];
    setRecords(list);
    setManifest(manifestRes.ok ? manifestRes.data : null);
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
      return "Genesis anchor";
    }
    const idx = chronologicalRecords.findIndex((r) => r.id === record.id);
    if (idx > 0) {
      const prior = chronologicalRecords[idx - 1];
      if (prior.sha256Hash === record.previousEventHash) {
        return `Linked to ${prior.id}`;
      }
      return `Mismatch vs ${prior.id}`;
    }
    return "Prior chain link";
  }

  function handleSelectRecord(recordId) {
    setSelectedRecordId(recordId);
    setBackendCheckNotice(null);
    requestAnimationFrame(() => {
      detailRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
      });
    });
  }

  async function handleCopy(label, value) {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(label);
      setTimeout(() => setCopiedKey(null), 1500);
    } catch {
      // Clipboard API unavailable.
    }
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
      handleSelectRecord(recordId);
    }
  }

  if (loading) {
    return <LoadingIndicator message="Verifying evidence vault chain..." />;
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
        <IconEvidence size={15} style={{ flexShrink: 0, marginTop: "2px" }} />
        <div>
          <strong>Tamper-Evident Scope Notice:</strong>{" "}
          {isSynthetic
            ? "Displaying MOCK DEMONSTRATION records because the backend evidence API is unreachable."
            : "SHA-256 hash chaining supports tamper-evident integrity checking of stored database records, but is not a legally certified chain-of-custody system."}
        </div>
      </div>

      <section className="card">
        <div className="card-header">
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
              <h2 className="card-title">Evidence Vault &amp; Integrity Chain</h2>
              {isSynthetic ? (
                <span className="demo-tag">Mock Results</span>
              ) : (
                <span className="badge status-verified">Live Hash Chain</span>
              )}
            </div>
            <p className="card-subtitle">
              Append-only event records linked by SHA-256 digests ({verifiedCount} Verified, {failedCount} Failed)
            </p>
          </div>

          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
            <button
              type="button"
              className="btn btn-sm btn-ghost"
              onClick={() =>
                setSortOrder((prev) => (prev === "asc" ? "desc" : "asc"))
              }
            >
              Order: {sortOrder === "asc" ? "Oldest → Newest" : "Newest → Oldest"}
            </button>
            {manifest && (
              <button
                type="button"
                className="btn btn-sm btn-primary"
                onClick={() =>
                  downloadJson("trust-labyrinth-evidence-manifest.json", manifest)
                }
              >
                <IconDownload size={12} />
                <span>Export Manifest</span>
              </button>
            )}
            <button
              type="button"
              className="btn btn-sm btn-ghost"
              onClick={loadEvidence}
            >
              <IconRefresh size={12} />
              <span>Re-verify</span>
            </button>
          </div>
        </div>

        {/* Manifest Summary Strip */}
        <div className="vault-manifest-bar" aria-label="Evidence manifest summary">
          <div className="vault-stat">
            <span className="vault-stat-label">Chain Status</span>
            <span
              className={`vault-stat-value ${
                failedCount > 0 || (manifest && !manifest.chain_valid)
                  ? "crimson"
                  : "emerald"
              }`}
            >
              {failedCount > 0 || (manifest && !manifest.chain_valid)
                ? "Integrity Mismatch"
                : records.length === 0
                ? "No Events Recorded"
                : `Verified (${verifiedCount}/${records.length})`}
            </span>
          </div>
          <div className="vault-stat">
            <span className="vault-stat-label">Chained Records</span>
            <span className="vault-stat-value mono">
              {manifest ? manifest.event_count : records.length} event(s)
            </span>
          </div>
          <div className="vault-stat">
            <span className="vault-stat-label">Manifest SHA-256 Digest</span>
            <span
              className="vault-stat-value mono"
              title={manifest?.manifest_sha256 || "Unavailable offline"}
            >
              {manifest?.manifest_sha256
                ? `${manifest.manifest_sha256.slice(0, 20)}…`
                : "Unavailable (offline)"}
            </span>
          </div>
          <div className="vault-stat">
            <span className="vault-stat-label">Last Verified</span>
            <span className="vault-stat-value mono">
              {manifest?.generated_at
                ? formatUtcTimestamp(manifest.generated_at)
                : records[0]?.checkedAt
                ? formatUtcTimestamp(records[0].checkedAt)
                : "—"}
            </span>
          </div>
        </div>

        {records.length === 0 ? (
          <div className="empty-state">
            <p style={{ color: "var(--text-secondary)", margin: 0 }}>
              No evidence verification records found yet.
            </p>
          </div>
        ) : (
          <div className="table-wrapper">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Timestamp (UTC)</th>
                  <th>Evidence ID</th>
                  <th>Event ID</th>
                  <th>Event Type</th>
                  <th>Incident</th>
                  <th>SHA-256 Hash</th>
                  <th>Previous Hash</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {displayedRecords.map((record) => {
                  const isSelected = record.id === selectedRecordId;
                  return (
                    <tr
                      key={record.id}
                      className={`clickable-row ${
                        isSelected ? "selected-row" : ""
                      }`}
                      onClick={() => handleSelectRecord(record.id)}
                      onKeyDown={(e) => handleRowKeyDown(e, record.id)}
                      tabIndex={0}
                      aria-selected={isSelected}
                    >
                      <td
                        className="mono cell-nowrap"
                        style={{ color: "var(--text-muted)", fontSize: "11.5px" }}
                      >
                        {formatUtcTimestamp(record.eventTimestamp || record.checkedAt)}
                      </td>
                      <td className="mono cell-nowrap" style={{ color: "var(--accent-blue)" }}>
                        {record.id}
                      </td>
                      <td className="mono cell-nowrap">{record.relatedEventId}</td>
                      <td className="cell-nowrap">{record.eventType || "—"}</td>
                      <td className="mono cell-nowrap">
                        {record.relatedIncidentId || "—"}
                      </td>
                      <td className="mono cell-nowrap" title={record.sha256Hash}>
                        {record.sha256Hash.slice(0, 14)}…
                      </td>
                      <td className="cell-nowrap">
                        <div className="mono" title={record.previousEventHash}>
                          {record.previousEventHash.slice(0, 14)}…
                        </div>
                        <div style={{ fontSize: "10.5px", color: "var(--text-muted)" }}>
                          {getChainLinkLabel(record)}
                        </div>
                      </td>
                      <td className="cell-nowrap">
                        <StatusBadge status={record.verificationStatus} />
                        {record.failureReason && (
                          <div
                            style={{
                              fontSize: "10.5px",
                              color: "var(--color-critical)",
                              marginTop: "3px",
                              maxWidth: "180px",
                              whiteSpace: "normal",
                            }}
                          >
                            {record.failureReason}
                          </div>
                        )}
                      </td>
                      <td className="cell-nowrap">
                        <button
                          type="button"
                          className={`btn btn-sm ${
                            isSelected ? "btn-primary" : "btn-ghost"
                          }`}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleSelectRecord(record.id);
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
        <section
          ref={detailRef}
          className="card detail-panel"
          aria-label="Selected evidence details"
        >
          <div className="card-header">
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                <h2 className="card-title">
                  Vault Record:{" "}
                  <span className="mono" style={{ color: "var(--accent-blue)" }}>
                    {selectedRecord.id}
                  </span>
                </h2>
                {isSynthetic ||
                selectedRecord.verificationSource === "mock_demonstration" ? (
                  <span className="demo-tag">Mock Result</span>
                ) : (
                  <span className="badge status-verified">Backend Hash Check</span>
                )}
              </div>
              <p className="card-subtitle">
                Full cryptographic digests and chain linkage for {selectedRecord.relatedEventId}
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
                {checkingBackend ? "Checking..." : "Verify Chain Now"}
              </button>
              <button
                type="button"
                className="btn btn-sm btn-ghost"
                onClick={() => setSelectedRecordId(null)}
              >
                Close
              </button>
            </div>
          </div>

          {backendCheckNotice &&
            backendCheckNotice.recordId === selectedRecord.id && (
              <div
                className={`notice-box ${
                  backendCheckNotice.verifiedByBackend ? "success" : "warning"
                }`}
                style={{ marginBottom: "12px" }}
                role="status"
              >
                {backendCheckNotice.message}
              </div>
            )}

          <div className="detail-grid" style={{ marginBottom: "10px" }}>
            <div className="detail-field">
              <div className="detail-label">Evidence ID</div>
              <div className="detail-value mono">{selectedRecord.id}</div>
            </div>
            <div className="detail-field">
              <div className="detail-label">Related Event / Incident</div>
              <div className="detail-value mono">
                {selectedRecord.relatedEventId}
                {selectedRecord.relatedIncidentId
                  ? ` • ${selectedRecord.relatedIncidentId}`
                  : ""}
              </div>
            </div>
            <div className="detail-field">
              <div className="detail-label">Event Timestamp (UTC)</div>
              <div className="detail-value mono">
                {formatUtcTimestamp(selectedRecord.eventTimestamp)}
              </div>
            </div>
            <div className="detail-field">
              <div className="detail-label">Verification Origin</div>
              <div className="detail-value">
                {isSynthetic ||
                selectedRecord.verificationSource === "mock_demonstration"
                  ? "Mock Demonstration Data"
                  : "Backend SHA-256 Chain Verifier"}
              </div>
            </div>
          </div>

          {selectedRecord.targetResource && (
            <div className="detail-field" style={{ marginBottom: "10px" }}>
              <div className="detail-label">Associated Event &amp; Target Resource</div>
              <div className="detail-value mono">
                {selectedRecord.eventType ? `${selectedRecord.eventType} — ` : ""}
                {selectedRecord.targetResource}
              </div>
            </div>
          )}

          <div className="detail-field" style={{ marginBottom: "10px" }}>
            <div className="hash-row">
              <div style={{ minWidth: 0 }}>
                <div className="detail-label">SHA-256 Event Hash</div>
                <div className="hash-full">{selectedRecord.sha256Hash}</div>
              </div>
              <button
                type="button"
                className="btn btn-sm btn-ghost"
                onClick={() => handleCopy("hash", selectedRecord.sha256Hash)}
              >
                <IconCopy size={12} />
                <span>{copiedKey === "hash" ? "Copied" : "Copy"}</span>
              </button>
            </div>
          </div>

          <div className="detail-field" style={{ marginBottom: "10px" }}>
            <div className="hash-row">
              <div style={{ minWidth: 0 }}>
                <div className="detail-label">
                  Previous-Event Hash ({getChainLinkLabel(selectedRecord)})
                </div>
                <div className="hash-full">
                  {selectedRecord.previousEventHash}
                </div>
              </div>
              <button
                type="button"
                className="btn btn-sm btn-ghost"
                onClick={() =>
                  handleCopy("prev", selectedRecord.previousEventHash)
                }
              >
                <IconCopy size={12} />
                <span>{copiedKey === "prev" ? "Copied" : "Copy"}</span>
              </button>
            </div>
          </div>

          <div className="detail-grid">
            <div className="detail-field">
              <div className="detail-label">Status Checked At</div>
              <div className="detail-value mono">
                {formatUtcTimestamp(selectedRecord.checkedAt)}
              </div>
            </div>
            <div className="detail-field">
              <div className="detail-label">Integrity Note</div>
              <div className="detail-value">
                {selectedRecord.failureReason ||
                  (isSynthetic ||
                  selectedRecord.verificationSource === "mock_demonstration"
                    ? "Sample verified entry for demonstration purposes only."
                    : "Backend hash-chain check reported valid. Supports tamper-evidence, not legal chain of custody.")}
              </div>
            </div>
          </div>
        </section>
      )}
    </>
  );
}
