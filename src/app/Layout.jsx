import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import BackToTop from "../components/BackToTop";
import Footer from "../components/Footer";
import OfflineBanner from "../components/OfflineBanner";
import Header from "./Header";
import MobileBottomNav from "./MobileBottomNav";
import { useScrollRestoration } from "../hooks/useScrollRestoration";
import { useDetailPopGuard } from "../hooks/useDetailView";
import {
  ROUTES,
  isCollectionsRoute,
  isPersonRoute,
  isProviderRoute,
  isTitleRoute,
  isTvosViewportRoute,
} from "../constants/routes";
import { StudioShell } from "../shell/StudioShell";

function isStudioV3Route(pathname = "") {
  return (
    pathname === ROUTES.HOME ||
    pathname === ROUTES.DISCOVER ||
    pathname === ROUTES.MOVIES ||
    pathname === ROUTES.SERIES ||
    pathname === ROUTES.SERIES_ALIAS ||
    pathname === ROUTES.SEARCH ||
    pathname === ROUTES.WATCHLIST ||
    ROUTES.WATCHLIST_ALIASES.includes(pathname) ||
    pathname === ROUTES.HISTORY ||
    pathname === ROUTES.HISTORY_ALIAS ||
    pathname === ROUTES.SETTINGS ||
    pathname === ROUTES.SETTINGS_ALIAS ||
    pathname === ROUTES.VERIFY_EMAIL ||
    isProviderRoute(pathname) ||
    isTitleRoute(pathname) ||
    isPersonRoute(pathname) ||
    isCollectionsRoute(pathname) ||
    pathname.startsWith("/category/") ||
    pathname.startsWith("/categories/") ||
    pathname.startsWith("/genre/") ||
    pathname.startsWith("/genres/")
  );
}

function Layout({ children }) {
  useScrollRestoration();
  const location = useLocation();
  useDetailPopGuard();
  const mainRef = useRef(null);

  /* Pause ambient/hero/motion animations when the tab is hidden so a background
     tab never burns CPU/GPU on infinite drift loops. Restored on visibility. */
  useEffect(() => {
    const sync = () => {
      document.documentElement.classList.toggle("streamly-paused", document.hidden);
    };
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => document.removeEventListener("visibilitychange", sync);
  }, []);

  useEffect(() => {
    const main = mainRef.current;
    const active = document.activeElement;
    if (main?.contains(active)) return;
    // The shell search survives route changes and owns focus while the viewer
    // types; the page shell must not pull the caret away from it.
    if (active?.closest?.(".sq")) return;
    main?.focus({ preventScroll: true });
    // Pathname only: a query-string update is in-page state, so it must not
    // yank focus out of a live input (the search box) into the page shell.
  }, [location.pathname]);

  /* The transition key is the PATH, never the full URL, so query-string
     updates (live search, settings tabs, episode picks) never remount chrome. */
  const routeKey = location.pathname;
  if (isStudioV3Route(routeKey) || !isTvosViewportRoute(routeKey)) {
    return <StudioShell mainRef={mainRef}>{children}</StudioShell>;
  }
  const isTvosRoute = isTvosViewportRoute(routeKey);

  return (
    <div className={isTvosRoute ? "tvos-viewport" : "app-container"}>
      {!isTvosRoute && (
        <>
          <a className="skip-link" href="#main-content">
            Skip to content
          </a>
          <Header />
        </>
      )}
      {!isTvosRoute && <OfflineBanner />}

      <main className={isTvosRoute ? "tvos-stage" : "app-main"} id="main-content" tabIndex={-1} ref={mainRef}>
        {isTvosRoute ? children : <div key={routeKey}>{children}</div>}
      </main>

      {!isTvosRoute && (
        <>
          <BackToTop />
          <Footer />
          <MobileBottomNav />
        </>
      )}
    </div>
  );
}

export default Layout;
