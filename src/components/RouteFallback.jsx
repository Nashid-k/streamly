import { memo } from "react";
import MovieCardSkeleton from "./MovieCardSkeleton";
import MovieDetailsSkeleton from "./MovieDetailsSkeleton";
import PersonSkeleton from "./person/PersonSkeleton";
import {
  TvSkeletonHero,
  TvSkeletonPosterGrid,
  TvSkeletonPosterRail,
} from "../tvos/components/TvSkeleton";
import {
  ROUTES,
  isPersonRoute,
  isProviderRoute,
  isTitleRoute,
} from "../constants/routes";

/* ── Route-level Suspense fallbacks ────────────────────────────────────────
   The fallback is the first paint on a cold load, a refresh, and a chunk
   miss, so it must be shaped like the page that replaces it: the tvOS stage
   for Home/Discover/Provider/Search/Details/Person/Music/Settings/Watchlist,
   and the web content-page shell for History/Collections. Legacy 2.0 web
   skeletons (`.home-page`, `.discovery-page`, `.sk-hero`, `.dp.sk-detail`)
   are gone — every route now paints its own current surface. */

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
  if (path === ROUTES.MUSIC) return "music";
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

function SkeletonLine({ width = "100%", height = 14, radius = 8 }) {
  return (
    <span
      className="tvos-skel"
      style={{ width, height, borderRadius: radius }}
      aria-hidden="true"
    />
  );
}

function ContentHeaderSkeleton({ titleWidth = "min(52%, 420px)", showBack = true, actions }) {
  return (
    <div className="content-page-header" aria-hidden="true">
      <div className="content-page-header__copy">
        {showBack && <SkeletonLine width={88} height={16} />}
        <SkeletonLine width={88} height={12} />
        <SkeletonLine width={titleWidth} height="clamp(30px, 4vw, 44px)" radius={12} />
        <SkeletonLine width="min(70%, 560px)" height={14} />
      </div>
      {actions && <div className="content-page-header__actions">{actions}</div>}
    </div>
  );
}

function PosterGridSkeleton({ count = 12, showInfo = true }) {
  return (
    <div className="gr" aria-hidden="true">
      {Array.from({ length: count }, (_, index) => (
        <MovieCardSkeleton key={index} index={index} showInfo={showInfo} />
      ))}
    </div>
  );
}

/* ── Home ────────────────────────────────────────────────────────────────
   Mirrors HomeScreen: top-right liquid-glass controls, full-bleed Top Shelf,
   the dock row, and the catalogue rails below it. */
function HomeFallback() {
  return (
    <div className="tvos-home-screen tvos-home-screen--skeleton" style={{ height: "100%" }}>
      <div className="tvos-home-topbar tvos-home-topbar--skeleton">
        <div className="tvos-home-topbar-group" aria-hidden="true">
          <span className="tvos-skel tvos-skel-pill" style={{ width: 118 }} />
          <span className="tvos-skel tvos-skel-pill" style={{ width: 96 }} />
          <span className="tvos-skel tvos-skel-pill" style={{ width: 156 }} />
        </div>
      </div>

      <TvSkeletonHero variant="home" label="Loading featured titles" />

      <div className="tvos-skel-dock" aria-hidden="true">
        {Array.from({ length: 6 }, (_, index) => (
          <span className="tvos-skel tvos-skel-app-tile" key={index} />
        ))}
      </div>

      <div className="tvos-skel-app-grid" aria-hidden="true">
        {Array.from({ length: 12 }, (_, index) => (
          <span className="tvos-skel tvos-skel-app-tile" key={index} />
        ))}
      </div>

      <div
        className="tvos-home-rails"
        style={{ display: "flex", flexDirection: "column", gap: 38 }}
      >
        <TvSkeletonPosterRail count={6} label="Loading Continue Watching" />
        <TvSkeletonPosterRail count={6} label="Loading provider highlights" />
      </div>
    </div>
  );
}

/* ── Discover / Movies / Series / Provider ───────────────────────────────
   Mirrors ProviderApp: sticky glass toolbar + provider tabs, the 460px
   cinematic hero, then the two 12-card catalogue grids. */
function ProviderFallback() {
  return (
    <div className="tvos-provider-skeleton">
      <header className="tvos-provider-header--skeleton" aria-hidden="true">
        <span className="tvos-skel tvos-skel-pill" style={{ width: 112 }} />

        <div className="liquid-glass-surface tvos-provider-tabs--skeleton">
          {Array.from({ length: 3 }, (_, index) => (
            <span
              className="tvos-skel"
              key={index}
              style={{ width: index === 2 ? 96 : 78, height: 34, borderRadius: 999 }}
            />
          ))}
        </div>

        <span className="tvos-skel tvos-skel-circle" style={{ justifySelf: "end" }} />
      </header>

      <div
        style={{
          padding:
            "8px var(--tvos-safe-horizontal) max(32px, env(safe-area-inset-bottom))",
          display: "flex",
          flexDirection: "column",
          gap: "clamp(24px, 4vw, 42px)",
        }}
      >
        <TvSkeletonHero variant="provider" label="Loading provider catalog" />
        <TvSkeletonPosterGrid count={12} label="Loading provider series" />
        <TvSkeletonPosterGrid count={12} label="Loading provider movies" />
      </div>
    </div>
  );
}

/* ── Search ──────────────────────────────────────────────────────────────
   Mirrors SearchInterface: close circle + input shell, the segmented category
   bar, then the heading and results grid. */
function SearchFallback() {
  return (
    <div className="tvos-search-skeleton">
      <div className="tvos-search-skeleton__inner">
        <div className="tvos-search-toolbar--skeleton" aria-hidden="true">
          <span className="tvos-skel tvos-skel-pill" style={{ width: 92, height: 54 }} />
          <span
            className="tvos-skel"
            style={{ flex: 1, height: 54, borderRadius: 999 }}
          />
        </div>

        <div
          style={{
            display: "inline-flex",
            gap: 4,
            padding: 4,
            borderRadius: 999,
            alignSelf: "flex-start",
            background: "rgba(255,255,255,0.06)",
            border: "1px solid rgba(255,255,255,0.1)",
          }}
          aria-hidden="true"
        >
          {[56, 74, 86, 72, 68, 58].map((width, index) => (
            <span
              className="tvos-skel"
              key={index}
              style={{ width, height: 36, borderRadius: 999 }}
            />
          ))}
        </div>

        <span className="tvos-skel" style={{ width: 180, height: 22, borderRadius: 9 }} aria-hidden="true" />

        <TvSkeletonPosterGrid count={12} heading={false} label="Loading search results" />
      </div>
    </div>
  );
}

/* ── Music ───────────────────────────────────────────────────────────────
   Mirrors MusicApp: glass sidebar with the Music wordmark and five tabs,
   search shell + square album grid in the main column. */
function MusicFallback() {
  return (
    <div className="tvos-split-280 tvos-music-skeleton">
      <aside className="liquid-glass-sidebar tvos-music-sidebar--skeleton" aria-hidden="true">
        <span className="tvos-skel" style={{ width: "58%", height: 30, marginBottom: 8 }} />
        {Array.from({ length: 5 }, (_, index) => (
          <span
            className="tvos-skel"
            key={index}
            style={{ width: "100%", height: 46, borderRadius: 999 }}
          />
        ))}
        <span
          className="tvos-skel"
          style={{ width: "100%", height: 1, marginBlock: 8, borderRadius: 0 }}
        />
        <span className="tvos-skel" style={{ width: "84%", height: 46, borderRadius: 999 }} />
      </aside>

      <div className="tvos-music-main--skeleton">
        <span className="tvos-skel" style={{ width: "100%", height: 58, borderRadius: 999 }} />
        <div
          className="liquid-glass-surface tvos-music-engine--skeleton"
          style={{
            borderRadius: 28,
            padding: "26px 32px",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 24,
            flexShrink: 0,
          }}
          aria-hidden="true"
        >
          <div style={{ display: "flex", flexDirection: "column", gap: 10, minWidth: 0 }}>
            <span className="tvos-skel" style={{ width: 190, height: 13, borderRadius: 7 }} />
            <span className="tvos-skel" style={{ width: "min(420px, 58vw)", height: 32, borderRadius: 10 }} />
            <span className="tvos-skel" style={{ width: "min(560px, 64vw)", height: 14 }} />
          </div>
          <div style={{ display: "flex", gap: 14, flexShrink: 0 }}>
            <span className="tvos-skel" style={{ width: 156, height: 52, borderRadius: 999 }} />
            <span className="tvos-skel" style={{ width: 196, height: 52, borderRadius: 999 }} />
          </div>
        </div>
        <span className="tvos-skel" style={{ width: 220, height: 24, borderRadius: 9 }} aria-hidden="true" />
        <TvSkeletonPosterGrid
          count={10}
          cardAspect="square"
          heading={false}
          label="Loading Apple Music"
        />
      </div>
    </div>
  );
}

/* ── Settings ────────────────────────────────────────────────────────────
   Mirrors SettingsApp: 420px glass navigation column + the panel that
   holds the section heading, description and row controls. */
function SettingsFallback() {
  return (
    <div className="tvos-split-420 tvos-settings-skeleton">
      <div className="liquid-glass-sidebar tvos-music-sidebar--skeleton" aria-hidden="true">
        <span className="tvos-skel" style={{ width: "56%", height: 32, marginBottom: 8 }} />
        {Array.from({ length: 8 }, (_, index) => (
          <span
            className="tvos-skel"
            key={index}
            style={{ width: "100%", height: 46, borderRadius: 999 }}
          />
        ))}
      </div>

      <div
        className="liquid-glass-surface tvos-settings-panel"
        style={{
          borderRadius: 34,
          padding: 40,
          display: "flex",
          flexDirection: "column",
          gap: 18,
        }}
        aria-hidden="true"
      >
        <span className="tvos-skel" style={{ width: "42%", height: 34, borderRadius: 10 }} />
        <span className="tvos-skel" style={{ width: "72%", height: 14 }} />
        {Array.from({ length: 6 }, (_, index) => (
          <span className="tvos-skel tvos-settings-row-skel" key={index} />
        ))}
      </div>
    </div>
  );
}

/* ── Watchlist ───────────────────────────────────────────────────────────
   Mirrors WatchlistPage: back circle + "Up Next" title, then the Continue
   Watching and Watchlist poster-grid sections. */
function WatchlistFallback() {
  return (
    <div
      className="tvos-watchlist-page"
      style={{ height: "100%", overflowY: "auto" }}
    >
      <div
        className="tvos-watchlist-inner"
        style={{ padding: "var(--tvos-safe-vertical) var(--tvos-safe-horizontal)" }}
      >
        <div
          className="tvos-watchlist-heading"
          style={{ display: "flex", alignItems: "center", gap: 16, marginBottom: 36 }}
        >
          <span className="tvos-skel tvos-skel-circle" aria-hidden="true" />
          <span
            className="tvos-skel"
            style={{ width: 190, height: "clamp(28px, 3vw, 44px)", borderRadius: 14 }}
            aria-hidden="true"
          />
        </div>

        {Array.from({ length: 2 }, (_, section) => (
          <section key={section} style={{ marginBottom: 48 }} aria-hidden="true">
            <span
              className="tvos-skel"
              style={{ width: 220, height: 26, marginBottom: 18, borderRadius: 10 }}
            />
            <div className="tvos-watchlist-skeleton-grid">
              {Array.from({ length: 8 }, (_, index) => (
                <span
                  className="tvos-skel"
                  key={index}
                  style={{ width: "100%", aspectRatio: "2 / 3" }}
                />
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}

/* ── History (web content-page shell) ────────────────────────────────────
   Mirrors HistoryPage: library header, search field, three day-groups of
   poster cards. */
function HistoryFallback() {
  return (
    <div className="main-content content-page content-page--library">
      <div className="content-page__inner">
        <ContentHeaderSkeleton titleWidth="min(44%, 340px)" />

        <span
          className="tvos-skel"
          style={{ width: "100%", height: 54, borderRadius: 999, marginBlock: 24 }}
          aria-hidden="true"
        />

        {Array.from({ length: 2 }, (_, group) => (
          <section key={group} className="home-rails-section content-grid-section">
            <span
              className="tvos-skel"
              style={{ width: 150, height: 24, marginBottom: 16, borderRadius: 9 }}
              aria-hidden="true"
            />
            <PosterGridSkeleton count={6} />
          </section>
        ))}
      </div>
    </div>
  );
}

/* ── Collections listing (web content-page shell) ────────────────────────
   Mirrors ExploreCollectionsPage: back link, header, then the three-column
   list of 78px public-collection rows. */
function CollectionsFallback() {
  return (
    <div className="main-content content-page content-page--collection">
      <div className="content-page__inner">
        <SkeletonLine width={110} height={16} />
        <ContentHeaderSkeleton titleWidth="min(42%, 360px)" showBack={false} />

        <div className="tvos-skel-collection-grid">
          {Array.from({ length: 6 }, (_, index) => (
            <span
              className="tvos-skel"
              key={index}
              style={{ height: 78, borderRadius: 18 }}
              aria-hidden="true"
            />
          ))}
        </div>
      </div>
    </div>
  );
}

/* ── Public collection detail (web content-page shell) ───────────────────
   Mirrors PublicCollectionPage: back link, the 44px folder tile beside the
   title/subtitle copy, then the eight-card item grid. */
function CollectionFallback() {
  return (
    <div className="main-content content-page content-page--collection">
      <div className="content-page__inner">
        <SkeletonLine width={110} height={16} />

        <header className="content-page-header" aria-hidden="true">
          <div style={{ display: "flex", alignItems: "flex-start", gap: 14 }}>
            <span
              className="tvos-skel"
              style={{ width: 44, height: 44, borderRadius: 12, flexShrink: 0, marginTop: 4 }}
            />
            <div
              className="content-page-header__copy"
              style={{ display: "flex", flexDirection: "column", gap: 8 }}
            >
              <span
                className="tvos-skel"
                style={{ width: "min(260px, 60%)", height: 40, borderRadius: 12 }}
              />
              <SkeletonLine width={120} height={14} />
            </div>
          </div>
        </header>

        <div className="home-rails-section content-grid-section">
          <PosterGridSkeleton count={8} showInfo={false} />
        </div>
      </div>
    </div>
  );
}

/* ── Category / Genre (content-page shell inside the tvOS stage) ─────────
   Mirrors a ContentPageHeader + poster grid. Genre also carries the type and
   sort chip groups in the header's action column plus three banner-style
   discovery rails between the header and the results. */
function GenreFilterChipsSkeleton() {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10, alignItems: "flex-end" }}>
      <div style={{ display: "flex", gap: 8 }}>
        {[54, 76, 96].map((width, index) => (
          <span
            className="tvos-skel"
            key={index}
            style={{ width, height: 38, borderRadius: 999 }}
          />
        ))}
      </div>
      <div style={{ display: "flex", gap: 8 }}>
        {[72, 88, 68].map((width, index) => (
          <span
            className="tvos-skel"
            key={index}
            style={{ width, height: 32, borderRadius: 999 }}
          />
        ))}
      </div>
    </div>
  );
}

function GridFallback({ withRails = false }) {
  return (
    <div
      className={`main-content content-page content-page--collection${
        withRails ? " content-page--genre" : ""
      }`}
    >
      <div className="content-page__inner">
        <ContentHeaderSkeleton
          titleWidth={withRails ? "min(34%, 300px)" : "min(52%, 420px)"}
          actions={withRails ? <GenreFilterChipsSkeleton /> : undefined}
        />
        {withRails && (
          <div className="home-rails-section discovery-rails-inline">
            {[0, 1, 2].map((rail) => (
              <TvSkeletonPosterRail key={rail} count={8} label="Loading discovery rails" />
            ))}
          </div>
        )}
        <div className="home-rails-section content-grid-section">
          <PosterGridSkeleton count={12} />
        </div>
      </div>
    </div>
  );
}

/* ── Person ──────────────────────────────────────────────────────────────
   Mirrors the PersonDetailsPage loading state exactly (same `.pp-*` shapes
   the page itself paints while its query resolves). */
function PersonFallback() {
  return <PersonSkeleton />;
}

/* ── 404 ─────────────────────────────────────────────────────────────────
   The catch-all route is lazy too; give the web shell an honest 404-shaped
   placeholder instead of a poster grid that never becomes a 404. */
function NotFoundFallback() {
  return (
    <div className="not-found">
      <div className="not-found__inner" aria-busy="true">
        <span
          className="tvos-skel"
          style={{ width: 220, height: 120, borderRadius: 24 }}
          aria-hidden="true"
        />
        <SkeletonLine width="min(360px, 70%)" height={30} radius={12} />
        <SkeletonLine width="min(520px, 88%)" height={14} />
        <span
          className="tvos-skel"
          style={{ width: "min(520px, 100%)", height: 54, borderRadius: 999, marginTop: 16 }}
          aria-hidden="true"
        />
      </div>
    </div>
  );
}

const SHAPES = {
  home: HomeFallback,
  provider: ProviderFallback,
  search: SearchFallback,
  music: MusicFallback,
  settings: SettingsFallback,
  watchlist: WatchlistFallback,
  history: HistoryFallback,
  collections: CollectionsFallback,
  collection: CollectionFallback,
  category: GridFallback,
  genre: () => <GridFallback withRails />,
  person: PersonFallback,
  details: MovieDetailsSkeleton,
  notfound: NotFoundFallback,
};

/* `pathname` is supplied by AppRoutes' Suspense boundary. Kept memoised so a
   live search/caret update elsewhere in the shell cannot repaint the skeleton
   for the same route while its chunk resolves. */
const RouteFallback = memo(function RouteFallback({ pathname = "" }) {
  const Shape = SHAPES[shapeFor(pathname)] || NotFoundFallback;
  return (
    <div className="tvos-route-fallback" aria-busy="true">
      <Shape />
    </div>
  );
});

export { shapeFor };
export default RouteFallback;
