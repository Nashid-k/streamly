import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App.jsx";
import "./tvos/styles/tokens.css";
import "./tvos/styles/global.css";
import "./tvos/styles/focus.css";
import "./tvos/styles/liquid-glass.css";
import "./tvos/styles/animations.css";
import "./tvos/styles/appletv-player.css";
import "./tvos/styles/skeletons.css";
import "./tvos/styles/details.css";
import "./tvos/styles/person.css";
import "./tvos/styles/surfaces.css";
import "./tvos/styles/settings.css";
import "./styles/web.css";
import "./styles/apple-player.css";
import { ToastProvider } from "./components/Toast.jsx";
import { AuthProvider } from "./context/AuthContext.jsx";
import { PreferencesProvider } from "./context/PreferencesContext.jsx";
import { NotificationsProvider } from "./context/NotificationsContext.jsx";
import { I18nProvider } from "./i18n/index.jsx";

import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import { persistQueryCacheOptions } from "./queryCachePersister";
import { HelmetProvider } from "react-helmet-async";
import { Analytics } from "@vercel/analytics/react";
import { SpeedInsights } from "@vercel/speed-insights/react";
import { queryClient } from "./queryClient";
import { initGlobalErrorLogging, logBootDiagnostics, logDebug } from "./utils/debugLogger";
import { shouldAttemptRecovery, clearRuntimeCaches } from "./utils/chunkRecovery";

// Boot diagnostics — always visible in the console so "nothing loads" is
// traceable to offline / missing TMDB key / bad URL before anything else.
logBootDiagnostics("boot");
initGlobalErrorLogging();

// Auto-recover when old Vite chunks fail to preload after a deploy:
// wipe every Cache Storage bucket (old hashed assets + stale HTML shell)
// so the reload boots fresh. Shared 5s loop-guard with ErrorBoundary.
if (import.meta.env.PROD) {
  window.addEventListener('vite:preloadError', (event) => {
    event.preventDefault();
    if (!shouldAttemptRecovery('vite_reload')) return;
    clearRuntimeCaches().finally(() => window.location.reload());
  });

  // The service worker can't `respondWith` a replacement for a hard
  // `<script src>` (the entry bundle in index.html) — when that 404s it is
  // exactly a stale shell after a deploy. It posts a message instead; wipe
  // the caches and reload here (same throttle so the fallback UI still wins
  // if the CDN is genuinely down).
  // Service workers are optional (unsupported browsers and embedded webviews
  // must still boot normally). Registration below is guarded by the same
  // capability check; keep the recovery listener behind it too.
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.addEventListener('message', (event) => {
      if (!event.data || event.data.type !== 'STALE_SHELL_RECOVERY') return;
      if (!shouldAttemptRecovery('sw_stale_shell')) return;
      clearRuntimeCaches().finally(() => window.location.reload());
    });
  }
}

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <HelmetProvider>
      {/* PersistQueryClientProvider restores the catalogue cache from
          localStorage on mount (src/queryCachePersister.js). Queries wait for
          that restore before subscribing, so a reload paints persisted
          entries instead of skeletons. Writes are idle-scheduled, never
          synchronous-on-change. The library-wipe contract (AuthContext) also
          removes the persisted copy. */}
      <PersistQueryClientProvider client={queryClient} persistOptions={persistQueryCacheOptions}>
        <AuthProvider>
          <PreferencesProvider>
            <NotificationsProvider>
              <I18nProvider>
                <ToastProvider>
                  <App />
                </ToastProvider>
                <Analytics />
                {/* LCP/INP/CLS real-user timings; injects a same-origin
                    /_vercel/ script, so the CSP needs no extra origin. */}
                <SpeedInsights />
              </I18nProvider>
            </NotificationsProvider>
          </PreferencesProvider>
        </AuthProvider>
      </PersistQueryClientProvider>
    </HelmetProvider>
  </React.StrictMode>,
);

if ('serviceWorker' in navigator) {
  if (import.meta.env.PROD) {
    window.addEventListener('load', async () => {
      try {
        const buildTime = typeof __BUILD_TIME !== 'undefined' ? __BUILD_TIME : Date.now();
        const reg = await navigator.serviceWorker.register(`/sw.js?v=${buildTime}`);
        if (reg.waiting) {
          reg.waiting.postMessage({ type: 'SKIP_WAITING' });
        }
        reg.addEventListener('updatefound', () => {
          const installing = reg.installing;
          if (installing) {
            installing.addEventListener('statechange', () => {
              if (installing.state === 'installed' && navigator.serviceWorker.controller) {
                installing.postMessage({ type: 'SKIP_WAITING' });
              }
            });
          }
        });
        // The browser already schedules update checks. A 60s app-level poll
        // added background network/main-thread churn without changing when a
        // new worker actually activates; focus/visibility is the useful hook.
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState !== 'visible') return;
          reg.update().catch((error) => {
            logDebug("sw", "Service worker update check on focus failed.", { message: error?.message });
          });
        });
      } catch (error) {
        // Service workers are an enhancement (offline shell). A browser that
        // refuses registration must not break app boot; log it so "why does
        // offline not work here" has an answer.
        logDebug("sw", "Service worker registration failed.", { message: error?.message });
      }
    });
  } else {
    navigator.serviceWorker.getRegistrations().then((registrations) => {
      for (const reg of registrations) {
        reg.unregister();
      }
    }).catch((error) => {
      // Unregistering stale workers is best-effort cleanup (dev builds).
      logDebug("sw", "Could not unregister stale service workers.", { message: error?.message });
    });
  }
}
