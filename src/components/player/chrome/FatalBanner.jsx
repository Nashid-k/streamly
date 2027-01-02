import { AlertTriangle, ArrowLeft, RotateCw } from "lucide-react";

// Fatal failure banner in Studio v3 Editorial Obsidian:
// Preserves #err, #retry, role="alert", .nxt, .nxb, and .sec contracts.
export default function FatalBanner({ message, onRetry, onBack }) {
  if (!message) return null;
  return (
    <div key="np-fatal" id="err" className="np-fatal nxt">
      <div className="np-fatal-head">
        <span className="np-fatal-icon" aria-hidden="true">
          <AlertTriangle size={18} />
        </span>
        <div>
          <span className="np-fatal-eyebrow">Playback Error</span>
          <b role="alert">{message}</b>
        </div>
      </div>
      <div className="nxt-a">
        <button
          type="button"
          className="np-fatal-btn nxb"
          id="retry"
          onClick={onRetry}
        >
          <RotateCw size={14} aria-hidden="true" />
          <span>Try again</span>
        </button>
        <button
          type="button"
          className="np-fatal-btn nxb sec"
          aria-label="Back to browse"
          onClick={onBack}
        >
          <ArrowLeft size={14} aria-hidden="true" />
          <span>Back</span>
        </button>
      </div>
    </div>
  );
}
