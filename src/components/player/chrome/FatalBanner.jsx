// Fatal failure banner matching player v4 (.nxt#err):
// - Dark obsidian container (#0d1219, subtle border, shadow)
// - role="alert" message
// - .nxt-a actions: .nxb (Try again / Retry) and .nxb.sec (Back to browse)
import { motion, useReducedMotion } from "framer-motion";
import { useMotionTokens } from "../../../constants/motion";

export default function FatalBanner({ message, onRetry, onBack }) {
  const M = useMotionTokens(useReducedMotion());
  if (!message) return null;
  return (
    <div
      key="np-fatal"




      id="err"
      className="np-fatal nxt"

    >
      <b role="alert">
        {message}
      </b>
      <div className="nxt-a">
        <button
          type="button"
          className="np-fatal-btn nxb"
          id="retry"
          onClick={onRetry}

        >
          Try again
        </button>
        <button
          type="button"
          className="np-fatal-btn nxb sec"
          aria-label="Back to browse"
          onClick={onBack}

        >
          Back
        </button>
      </div>
    </div>
  );
}
