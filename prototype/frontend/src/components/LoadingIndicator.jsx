import React from "react";

export default function LoadingIndicator({ message = "Loading data..." }) {
  return (
    <div className="loading-box" role="status" aria-live="polite">
      <span>[Loading]</span>
      <span>{message}</span>
    </div>
  );
}
