import { memo } from "react";
import {
  SignalLoader,
  SkeletonFeatureGrid,
  SkeletonHero,
  SkeletonPersonLedger,
  SkeletonQueueGrid,
  SkeletonRankGrid,
  SkeletonShelf,
  SkeletonShowcaseGrid,
  SkeletonTimelineLedger,
  SkeletonTrendStrips,
  TopProgressBar,
} from "../ui";
import {
  ROUTES,
  isPersonRoute,
  isProviderRoute,
  isTitleRoute,
} from "../constants/routes";

/* ── Studio v3 Route-level Suspense fallbacks ──────────────────────────────
   Shape-matched skeletons mirroring every page's bespoke layout, topped with
   the vermilion Signal Progress Rail for fluid route-transition feedback. */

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
    <div className="st-page-header st-skel-enter" aria-hidden="true">
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <div className="st-skel st-skel-pill" style={{ width: 98, height: 14 }} />
        <div className="st-skel" style={{ width: "min(340px, 60vw)", height: 42 }} />
        <div className="st-skel" style={{ width: "min(480px, 75vw)", height: 16 }} />
      </div>
      <SignalLoader label="Loading" />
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

function DiscoverFallback() {
  return (
    <div className="st-page-container" aria-hidden="true">
      <PageHeaderSkeleton />
      <SkeletonFeatureGrid count={9} />
    </div>
  );
}

function ProviderFallback() {
  return (
    <div aria-hidden="true">
      <SkeletonHero />
      <div className="st-container" style={{ display: "flex", flexDirection: "column", gap: 28, paddingBlock: 32 }}>
        <SkeletonShelf count={7} />
        <SkeletonRankGrid count={10} />
      </div>
    </div>
  );
}

function SearchFallback() {
  return (
    <div className="st-page-container" aria-hidden="true">
      <PageHeaderSkeleton />
      <div className="st-skel st-skel-pill" style={{ width: "100%", height: 52, marginBottom: 26 }} />
      <SkeletonTrendStrips count={9} />
    </div>
  );
}

function WatchlistFallback() {
  return (
    <div className="st-page-container" aria-hidden="true">
      <PageHeaderSkeleton />
      <SkeletonQueueGrid count={6} />
    </div>
  );
}

function HistoryFallback() {
  return (
    <div className="st-page-container" aria-hidden="true">
      <PageHeaderSkeleton />
      <SkeletonTimelineLedger count={6} />
    </div>
  );
}

function RankFallback() {
  return (
    <div className="st-page-container" aria-hidden="true">
      <PageHeaderSkeleton />
      <SkeletonRankGrid count={12} />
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
            <div key={i} className="st-skel" style={{ height: 38, borderRadius: 8, "--skel-delay": `${i * 35}ms` }} />
          ))}
        </div>
        <div className="st-settings-panel">
          <div className="st-skel" style={{ width: 200, height: 28 }} />
          <div className="st-skel" style={{ width: "65%", height: 14 }} />
          {Array.from({ length: 5 }, (_, i) => (
            <div key={i} className="st-skel" style={{ height: 68, borderRadius: 10, "--skel-delay": `${i * 45}ms` }} />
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
      <SkeletonShowcaseGrid count={6} />
    </div>
  );
}

function DetailsFallback() {
  return <SkeletonHero />;
}

function PersonFallback() {
  return (
    <div className="st-page-container" aria-hidden="true">
      <SkeletonPersonLedger count={8} />
    </div>
  );
}

function NotFoundFallback() {
  return (
    <div className="st-page-container" aria-hidden="true">
      <div className="st-empty-state">
        <SignalLoader label="Loading route" />
        <div className="st-skel" style={{ width: 240, height: 24 }} />
        <div className="st-skel" style={{ width: 320, height: 14 }} />
      </div>
    </div>
  );
}

const SHAPES = {
  home: HomeFallback,
  provider: DiscoverFallback,
  search: SearchFallback,
  settings: SettingsFallback,
  watchlist: WatchlistFallback,
  history: HistoryFallback,
  collections: CollectionsFallback,
  collection: RankFallback,
  category: RankFallback,
  genre: RankFallback,
  person: PersonFallback,
  details: DetailsFallback,
  notfound: NotFoundFallback,
};

const RouteFallback = memo(function RouteFallback({ pathname = "" }) {
  const shape = shapeFor(pathname);
  const path =
    pathname.length > 1 && pathname.endsWith("/") ? pathname.slice(0, -1) : pathname;
  const Shape =
    shape === "provider" && path !== ROUTES.DISCOVER
      ? ProviderFallback
      : SHAPES[shape] || NotFoundFallback;
  return (
    <div className="st-route-fallback st-skel-enter" data-fallback-shape={shape} aria-busy="true">
      <TopProgressBar label="Loading view" />
      <Shape />
    </div>
  );
});

export { shapeFor };
export default RouteFallback;