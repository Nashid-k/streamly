import { useEffect, useRef } from "react";
import { useLocation, useNavigationType } from "react-router-dom";
import BackToTop from "../components/BackToTop";
import Footer from "../components/Footer";
import OfflineBanner from "../components/OfflineBanner";
import Header from "./Header";
import MobileBottomNav from "./MobileBottomNav";
import { useScrollRestoration } from "../hooks/useScrollRestoration";
import { useDetailPopGuard } from "../hooks/useDetailView";
import { usePreferenceValue } from "../context/preferences";
import { NAV_ITEMS } from "../constants/navigation";

/* Depth ladder for direction: the dock tabs and utility screens share one
   rail level; genre/category/collection screens sit a step deeper and the
   watch/person screens a step deeper still. */
const ROUTE_DEPTH_SLOT = (pathname) => {
  if (pathname === "/") return 0;
  if (/^\/(genre|category|collections|public-collection|explore\/collections)/.test(pathname)) return 2;
  if (/^\/watch\//.test(pathname) || /^\/person\//.test(pathname)) return 3;
  return 1;
};

/* Which way is "forward"? Back/forward (POP) re-enters from the left — you
   came back the way you left. A PUSH into deeper pages arrives from the
   right and into shallower pages from the left; a PUSH between sibling dock
   tabs rides the rail itself (the sign of the tab move). +1 = travelling
   right/forward. */
function routeDirection(prevPath, nextPath, navigationType) {
  if (!prevPath || prevPath === nextPath) return 1;
  if (navigationType === "POP") return -1;
  const from = ROUTE_DEPTH_SLOT(prevPath);
  const to = ROUTE_DEPTH_SLOT(nextPath);
  if (from !== to) return to > from ? 1 : -1;
  const fromTab = NAV_ITEMS.findIndex((item) => item.match(prevPath));
  const toTab = NAV_ITEMS.findIndex((item) => item.match(nextPath));
  if (fromTab < 0 || toTab < 0 || fromTab === toTab) return 1;
  return toTab > fromTab ? 1 : -1;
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

  /* The transition key is the PATH, never the full URL. Keying on the query
     string remounted the whole page on every debounced `?q=` sync — the search
     box lost its caret after each keystroke (the input was destroyed, then the
     focus-main effect below claimed focus), typed characters that had not made
     it into the URL yet were dropped, the document jumped to the top and a
     full route transition played per letter. A query-string change is in-page
     state (live search, browse filters, settings tabs): the mounted page must
     survive it, so it animates nothing. */
  const routeKey = location.pathname;
  const isTvosRoute =
    routeKey === "/" ||
    routeKey === "/search" ||
    routeKey === "/settings" ||
    routeKey === "/discover" ||
    routeKey === "/series" ||
    routeKey === "/movies" ||
    routeKey === "/watchlist" ||
    routeKey === "/history" ||
    routeKey.startsWith("/provider") ||
    routeKey.startsWith("/watch") ||
    routeKey.startsWith("/category") ||
    routeKey.startsWith("/genre") ||
    routeKey.startsWith("/person");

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
