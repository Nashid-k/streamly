import { memo } from "react";
import { SkeletonCard, SkeletonHero, SkeletonShelf } from "../ui";
import {
  ROUTES,
  isPersonRoute,
  isProviderRoute,
  isTitleRoute,
} from "../constants/routes";

/* ── Studio v3 Route-level Suspense fallbacks ──────────────────────────────
   Zero .tvos-* / .liquid-glass-* leftovers. Every fallback matches the exact
   StudioShell layout and respects var(--st-nav-h) so nothing collapses under
   the fixed TopNav. */

const shapeFor = (pathname = "") => {
  const path =
    pathname.length > 1 && pathname.endsWith("/") ? pathname.slice(0, -1) : pathname;

  if (path === ROUTES.HOME) return "home";
  if (
    path === ROUTES.DISCOVER ||
    path === ROUTES.MOVIES ||
    path === ROUTES.SERIES ||
    path === ROUTES.SERIES_ALIAS ||
    isProviderRoute(path)
  ) {
    return "provider";
  }
  if (path === ROUTES.SEARCH) return "search";
  if (isTitleRoute(path)) return "details";
  if (isPersonRoute(path)) return "person";
  if (path.startsWith("/category/") || path.startsWith("/categories/")) return "category";
  if (path.startsWith("/genre/") || path.startsWith("/genres/")) return "genre";
  if (path === ROUTES.WATCHLIST || ROUTES.WATCHLIST_ALIASES.includes(path)) {
    return "watchlist";
  }
  if (path === ROUTES.HISTORY || path === ROUTES.HISTORY_ALIAS) return "history";
  if (
    path === ROUTES.COLLECTIONS ||
    path === ROUTES.LEGACY_EXPLORE_COLLECTIONS ||
    path === ROUTES.LEGACY_EXPLORE
  ) {
    return "collections";
  }
  if (
    path.startsWith("/collections/") ||
    path.startsWith("/collection/") ||
    path.startsWith("/public-collection/")
  ) {
    return "collection";
  }
  if (path === ROUTES.SETTINGS || path === ROUTES.SETTINGS_ALIAS) return "settings";
  return "notfound";
};

function PageHeaderSkeleton() {
  return (
    <div className="st-page-header" aria-hidden="true">
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <div className="st-skel" style={{ width: 92, height: 12 }} />
        <div className="st-skel" style={{ width: "min(340px, 60vw)", height: 42 }} />
        <div className="st-skel" style={{ width: "min(480px, 75vw)", height: 16 }} />
      </div>
    </div>
  );
}

function GridFallback({ count = 12 }) {
  return (
    <div className="st-page-container" aria-hidden="true">
      <PageHeaderSkeleton />
      <div className="st-media-grid">
        {Array.from({ length: count }, (_, i) => (
          <SkeletonCard key={i} />
        ))}
      </div>
    </div>
  );
}

function HomeFallback() {
  return (
    <div aria-hidden="true">
      <SkeletonHero />
      <div className="st-container" style={{ display: "flex", flexDirection: "column", gap: 28, paddingBlock: 32 }}>
        <SkeletonShelf count={7} />
        <SkeletonShelf count={7} />
      </div>
    </div>
  );
}

function SettingsFallback() {
  return (
    <div className="st-page-container" aria-hidden="true">
      <PageHeaderSkeleton />
      <div className="st-settings-layout">
        <div className="st-settings-nav">
          {Array.from({ length: 8 }, (_, i) => (
            <div key={i} className="st-skel" style={{ height: 38, borderRadius: 8 }} />
          ))}
        </div>
        <div className="st-settings-panel">
          <div className="st-skel" style={{ width: 200, height: 28 }} />
          <div className="st-skel" style={{ width: "65%", height: 14 }} />
          {Array.from({ length: 5 }, (_, i) => (
            <div key={i} className="st-skel" style={{ height: 68, borderRadius: 10 }} />
          ))}
        </div>
      </div>
    </div>
  );
}

function CollectionsFallback() {
  return (
    <div className="st-page-container" aria-hidden="true">
      <PageHeaderSkeleton />
      <div className="st-collections-grid">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="st-skel" style={{ height: 78 }} />
        ))}
      </div>
    </div>
  );
}

function DetailsFallback() {
  return <SkeletonHero />;
}

function PersonFallback() {
  return (
    <div className="st-page-container" aria-hidden="true">
      <div style={{ display: "flex", gap: 28, flexWrap: "wrap", marginBottom: 40 }}>
        <div className="st-skel" style={{ width: 200, height: 260, borderRadius: 14 }} />
        <div style={{ flex: 1, minWidth: 260, display: "flex", flexDirection: "column", gap: 14 }}>
          <div className="st-skel" style={{ width: 260, height: 42 }} />
          <div className="st-skel" style={{ width: "80%", height: 16 }} />
          <div className="st-skel" style={{ width: "65%", height: 16 }} />
        </div>
      </div>
      <div className="st-media-grid">
        {Array.from({ length: 6 }, (_, i) => (
          <SkeletonCard key={i} />
        ))}
      </div>
    </div>
  );
}

function NotFoundFallback() {
  return (
    <div className="st-page-container" aria-hidden="true">
      <div className="st-empty-state">
        <div className="st-skel" style={{ width: 120, height: 56 }} />
        <div className="st-skel" style={{ width: 240, height: 24 }} />
        <div className="st-skel" style={{ width: 320, height: 14 }} />
      </div>
    </div>
  );
}

const SHAPES = {
  home: HomeFallback,
  provider: GridFallback,
  search: GridFallback,
  settings: SettingsFallback,
  watchlist: GridFallback,
  history: GridFallback,
  collections: CollectionsFallback,
  collection: GridFallback,
  category: GridFallback,
  genre: GridFallback,
  person: PersonFallback,
  details: DetailsFallback,
  notfound: NotFoundFallback,
};

const RouteFallback = memo(function RouteFallback({ pathname = "" }) {
  const shape = shapeFor(pathname);
  const Shape = SHAPES[shape] || NotFoundFallback;
  return (
    <div className="st-route-fallback" data-fallback-shape={shape} aria-busy="true">
      <Shape />
    </div>
  );
});

export { shapeFor };
export default RouteFallback;
