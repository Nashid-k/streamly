import React from "react";
import { logError, logWarn } from "../utils/debugLogger";
import {
  isChunkLoadError,
  recoverFromChunkError,
  clearRuntimeCaches,
} from "../utils/chunkRecovery";

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    logError("ErrorBoundary", `Render crash caught (route: ${window.location.pathname}). UI shows fallback; navigate to recover.`, error, {
      route: window.location.pathname,
      chunkFailure: isChunkLoadError(error),
      componentStack: errorInfo?.componentStack?.split("\n").slice(0, 5).join("\n"),
    });

    // Auto-recover stale deployment chunks: clear every Cache Storage
    // bucket, then reload into a fresh boot. Detection covers the
    // Chromium, WebKit and Firefox wording (see chunkRecovery.js) and a
    // 5s throttle keeps a persistently failing chunk out of a reload
    // loop — the fallback UI below stays as the escape hatch.
    if (isChunkLoadError(error) && !recoverFromChunkError(error)) {
      logWarn("recovery", "Stale-chunk reload suppressed by throttle — fallback shown.", {
        route: window.location.pathname,
      });
    }
  }

  render() {
    if (this.state.hasError) {
      if (isChunkLoadError(this.state.error)) {
        return (
          <div

          >
            {/* Spinner */}
            <div

            />
            <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
            <h1

            >
              Updating Application
            </h1>
            <p>
              Fetching the latest version…
            </p>
            {/* Escape hatch when the loop-guard suppressed auto-recovery
                (or a previous reload failed): wipe caches + reload. */}
            <button
              onClick={() => clearRuntimeCaches().finally(() => window.location.reload())}

            >
              Reload App
            </button>
          </div>
        );
      }

      return (
        <div

        >
          <h1

          >
            Something went wrong
          </h1>
          <p>
            Don&rsquo;t worry &mdash; this isn&rsquo;t your fault. Try again, or head
            back home. If it keeps happening, reloading the app usually clears it.
          </p>
          <div>
            <button
              onClick={() => {
                this.setState({ hasError: false });
                window.location.href = "/";
              }}

            >
              Return to Home
            </button>
            {/* Escape hatch when the loop guard suppressed auto-recovery
                (e.g. a stale chunk after a deploy): wipe caches + reload. */}
            <button
              onClick={() => clearRuntimeCaches().finally(() => window.location.reload())}

            >
              Reload App
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
