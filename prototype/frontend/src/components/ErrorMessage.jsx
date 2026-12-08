import React from "react";

export default function ErrorMessage({
  message,
  onRetry,
  variant = "warning",
}) {
  if (!message) {
    return null;
  }

  const isError = variant === "error";

  return (
    <div
      className={`alert-banner ${isError ? "is-error" : ""}`}
      role="alert"
    >
      <div>
        <strong>{isError ? "API Error: " : "Notice: "}</strong>
        <span>{message}</span>
      </div>
      {onRetry && (
        <button type="button" className="btn btn-sm" onClick={onRetry}>
          Retry Connection
        </button>
      )}
    </div>
  );
}
