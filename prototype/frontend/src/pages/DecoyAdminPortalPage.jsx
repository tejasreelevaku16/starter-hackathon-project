import React, { useState } from "react";
import { recordSecurityEvent } from "../services/api.js";

const SECRET_PATTERNS = [
  "password=",
  "api_key=",
  "apikey=",
  "secret=",
  "bearer ",
  "aws_secret_access_key",
  "private key",
];

function sanitizeActorLabel(rawUsername) {
  const trimmed = String(rawUsername || "").trim().slice(0, 80);
  if (!trimmed) return "synthetic-admin-visitor";
  const lowered = trimmed.toLowerCase();
  if (SECRET_PATTERNS.some((pattern) => lowered.includes(pattern))) {
    return "synthetic-admin-visitor";
  }
  return trimmed;
}

/**
 * Interactive synthetic decoy admin portal (decoy-admin-portal-001).
 * Visually distinct corporate billing portal facade. Passwords entered here
 * are discarded immediately in the browser and are never transmitted, logged,
 * or stored anywhere.
 */
export default function DecoyAdminPortalPage({
  onReturnToConsole,
  onEventRecorded = null,
}) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [authNotice, setAuthNotice] = useState(null);

  async function handleSubmit(e) {
    e.preventDefault();

    // Immediately discard any entered password value without reading or storing it.
    setPassword("");

    const actorLabel = sanitizeActorLabel(username);
    setSubmitting(true);
    setAuthNotice(null);

    try {
      // Only send allowlisted synthetic metadata matching EventCreate schema.
      const result = await recordSecurityEvent({
        event_type: "decoy_admin_login_attempt",
        resource_type: "decoy_admin",
        resource_id: "decoy-admin-portal-001",
        actor_label: actorLabel,
      });
      if (result.ok && onEventRecorded) {
        onEventRecorded(result.data);
      }
    } finally {
      // Always display a neutral failure message; never expose detection rules or alert status.
      setAuthNotice(
        "Sign-in failed. The credentials entered could not be verified. If you need access, contact the IT Service Desk."
      );
      setSubmitting(false);
    }
  }

  return (
    <div className="honeypot-shell">
      <header className="honeypot-topbar">
        <div className="honeypot-brand">
          <div className="honeypot-brand-mark" aria-hidden="true">
            NF
          </div>
          <div>
            <div className="honeypot-brand-name">Nexus Finance Technologies</div>
            <div className="honeypot-brand-sub">Internal Billing Administration</div>
          </div>
        </div>

        <span className="honeypot-env-chip">Internal Network • Isolated Demo</span>
      </header>

      <main className="honeypot-main">
        <section className="honeypot-card" aria-labelledby="billing-login-title">
          <div className="honeypot-card-header">
            <h1 id="billing-login-title" className="honeypot-title">
              Billing Console Sign In
            </h1>
            <p className="honeypot-subtitle">
              Authorized finance and systems administrators only. Enter your
              directory username and password to continue.
            </p>
          </div>

          {authNotice && (
            <div className="honeypot-error" role="alert">
              {authNotice}
            </div>
          )}

          <form
            className="honeypot-form"
            onSubmit={handleSubmit}
            autoComplete="off"
          >
            <div className="honeypot-field">
              <label htmlFor="billing-username" className="honeypot-label">
                Corporate Username
              </label>
              <input
                id="billing-username"
                name="username"
                type="text"
                className="honeypot-input"
                placeholder="e.g. aarav.sharma"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                autoComplete="off"
                maxLength={80}
                required
              />
            </div>

            <div className="honeypot-field">
              <label htmlFor="billing-password" className="honeypot-label">
                Password
              </label>
              <input
                id="billing-password"
                name="password"
                type="password"
                className="honeypot-input"
                placeholder="Enter password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="new-password"
                required
              />
            </div>

            <button
              type="submit"
              className="honeypot-submit"
              disabled={submitting}
            >
              {submitting ? "Verifying..." : "Sign In"}
            </button>
          </form>

          <div className="honeypot-meta-row">
            <span>Billing Portal v4.2</span>
            <span>Session Timeout: 15 min</span>
          </div>
        </section>

        <p className="honeypot-disclaimer">
          Local hackathon simulation. Passwords entered on this form are
          discarded immediately in memory and are never transmitted, logged, or
          stored.
        </p>
      </main>

      <footer className="honeypot-footer">
        <button
          type="button"
          className="honeypot-return-btn"
          onClick={onReturnToConsole}
        >
          ← Return to SOC Console
        </button>
        <span className="honeypot-footer-note">
          © Nexus Finance Technologies (Fictional Demo Environment)
        </span>
      </footer>
    </div>
  );
}
