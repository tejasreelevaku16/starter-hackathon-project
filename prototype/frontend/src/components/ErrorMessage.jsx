import React from "react";
import { IconRefresh } from "./Icons.jsx";

export default function ErrorMessage({ message, onRetry, variant = "error" }) {
  return (
    <div className={`notice-box ${variant}`} role="alert">
      <div style={{ flex: 1 }}>
        <strong>{variant === "warning" ? "Notice: " : "Error: "}</strong>
        {message}
      </div>
      {onRetry && (
        <button type="button" className="btn btn-sm" onClick={onRetry}>
          <IconRefresh size={12} />
          <span>Retry</span>
        </button>
      )}
    </div>
  );
}
