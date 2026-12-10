import MovieCardSkeleton from "./MovieCardSkeleton";
import MovieDetailsSkeleton from "./MovieDetailsSkeleton";
import HomeSkeletonRail from "./home/HomeSkeletonRail";
import { ROUTES, isPersonRoute, isProviderRoute, isTitleRoute } from "../constants/routes";

/* Shape-matched 2.0 Suspense fallback for lazy route chunks mirroring
   `streamly_2.0.html` (.hero.sk-hero, HomeSkeletonRail, MovieDetailsSkeleton,
   .ph.sk.sk-ph + .gr). */

const HERO_DOT_COUNT = 5;

const shapeFor = (pathname = "") => {
  if (pathname === ROUTES.HOME) return "home";
  if (pathname === ROUTES.MOVIES) return "movies";
  if (pathname === ROUTES.SERIES) return "series";
  if (pathname === ROUTES.DISCOVER || isProviderRoute(pathname)) return "movies";
  if (isTitleRoute(pathname)) return "details";
  if (isPersonRoute(pathname)) return "person";
  if (pathname.startsWith(ROUTES.SEARCH)) return "search";
  if (pathname.startsWith("/category") || pathname.startsWith("/genre"))
    return "grid";
  if (pathname.startsWith(ROUTES.WATCHLIST) || pathname.startsWith(ROUTES.HISTORY))
    return "list";
  if (pathname === ROUTES.COLLECTIONS || pathname.startsWith(ROUTES.LEGACY_EXPLORE_COLLECTIONS))
    return "collections";
  if (pathname.startsWith("/collections/") || pathname.startsWith("/collection/")) return "collection";
  if (pathname.startsWith(ROUTES.SETTINGS)) return "settings";
  return "grid";
};


function Hero2Skeleton({ scene = "home" }) {
  const isBrowse = scene === "movies" || scene === "series";
  return (
    <section
      className={`hero sk-hero skeleton-hero${isBrowse ? " hero-container hero-container--browse" : ""}`}
      data-sk-scene={scene}
      aria-hidden="true"
    >
      <div className="hbd sk sk-hbd" />
      <div className="hx">
        <div className="hh"><span className="sk sk-ht" /></div>
        <p className="hm"><span className="sk sk-hm" /></p>
        <div className="hdw">
          <p className="hd sk-hd">
            <span className="sk sk-line" />
            <span className="sk sk-line" />
            <span className="sk sk-line short" />
          </p>
        </div>
        <div className="btns">
          <span className="btn p sk sk-btn" />
          <span className="btn g sk sk-btn sm" />
          <span className="btn g sk sk-btn lg" />
        </div>
      </div>
      <div className="dots glass sk-dots">
        {Array.from({ length: HERO_DOT_COUNT }, (_, index) => (
          <button key={index} type="button" tabIndex={-1} disabled>
            <span className={`sk sk-dot${index ? " dot-idle" : ""}`} />
          </button>
        ))}
      </div>
    </section>
  );
}

function GridSkeleton({ count = 12, grid = "gr discovery-grid", showInfo = false, style }) {
  return (
    <div className={grid}>
      {Array.from({ length: count }, (_, i) => (
        <MovieCardSkeleton key={i} index={i} showInfo={showInfo} />
      ))}
    </div>
  );
}

function HeadLine({ width = "min(46%, 380px)", height = "2.4rem", marginBottom = "0.75rem" }) {
  return (
    <div
      className="sk"

    />
  );
}

function DiscoverSkeleton({ scene }) {
  return (
    <div className="discovery-page main-content--has-hero" data-sk-scene={scene}>
      <Hero2Skeleton scene={scene} />
      <section className="discover">
        <div className="discover-head">
          <div className="discover-heading">
            <div className="sk" />
            <div className="sk" />
          </div>
          <div className="filter-bar">
            {[94, 82, 82, 74, 96, 88].map((w, i) => (
              <div key={i} className="sk" />
            ))}
          </div>
        </div>
      </section>
      <div className="home-rails-section discovery-rails-section">
        <HomeSkeletonRail cards={6} scene={scene} label="Trending Now" wide rowIndex={0} />
      </div>
      <div className="home-rails-section discovery-rails-section" data-sk-scene={scene}>
        <GridSkeleton count={12} grid="gr discovery-gr" showInfo />
      </div>
    </div>
  );
}

const SHAPES = {
  home: () => (
    <div className="home-page main-content main-content--has-hero main">
      <Hero2Skeleton scene="home" />
      <div className="home-rails-section">
        <HomeSkeletonRail scene="provider" cards={12} label="Browse by Provider" rowIndex={0} />
        <HomeSkeletonRail scene="continue" cards={6} label="Continue Watching" wide rowIndex={1} />
        <HomeSkeletonRail scene="home" cards={8} label="Trending Movies" rowIndex={2} />
      </div>
    </div>
  ),

  movies: () => <DiscoverSkeleton scene="movies" />,

  series: () => <DiscoverSkeleton scene="series" />,

  /* /watch — the page itself mounts MovieDetailsSkeleton while its query
     loads, so the fallback IS the page's first paint. */
  details: () => <MovieDetailsSkeleton />,

  person: () => (
    <div className="main-content content-page person-page person-page--loading">
      <div className="content-page__inner">
        <div>
          <div className="sk" />
        </div>
        <div

        >
          <div
            className="sk"

          />
          <div>
            <div className="sk" />
            <div>
              {[86, 124, 144].map((w, i) => (
                <div key={i} className="sk" />
              ))}
            </div>
            <div>
              {[100, 90, 72].map((w, i) => (
                <div key={i} className="sk" />
              ))}
            </div>
          </div>
        </div>
        <div className="home-rails-section content-grid-section">
          <HomeSkeletonRail cards={4} scene="person" label="Known For" rowIndex={0} />
        </div>
        <div className="home-rails-section content-grid-section">
          <GridSkeleton count={8} showInfo />
        </div>
      </div>
    </div>
  ),

  /* .gr.search-results-grid matches SearchPage's 2.0 loading state. */
  search: () => (
    <div className="main-content content-page search-page">
      <div className="content-page__inner">
        <div
          className="sk"

        />
        <div>
          {[76, 86, 94, 78].map((w, i) => (
            <div key={i} className="sk" />
          ))}
        </div>
        <div className="home-rails-section content-grid-section">
          <GridSkeleton count={12} grid="gr search-results-grid" showInfo />
        </div>
      </div>
    </div>
  ),

  grid: () => (
    <div className="main-content content-page">
      <div className="content-page__inner">
        <div className="content-page-header">
          <div className="content-page-header__copy">
            <HeadLine width="min(42%, 320px)" height="clamp(30px, 4vw, 44px)" marginBottom="0.65rem" />
            <HeadLine width="min(58%, 420px)" height="14px" marginBottom="0" />
          </div>
        </div>
        <div className="home-rails-section content-grid-section">
          <GridSkeleton count={12} showInfo />
        </div>
      </div>
    </div>
  ),

  list: () => (
    <div className="discovery-page watchlist-page" data-sk-scene="list">
      <header className="wl-header wl-header--standalone">
        <div className="discover-head wl-header__inner">
          <div className="discover-heading">
            <HeadLine width="min(260px, 55vw)" height="clamp(30px, 4vw, 44px)" marginBottom="0.5rem" />
            <HeadLine width="min(320px, 70vw)" height="14px" marginBottom="0" />
          </div>
          <div className="filter-bar">
            {[94, 78, 108, 128].map((w, i) => (
              <div key={i} className="sk" />
            ))}
          </div>
        </div>
      </header>
      <section className="home-rails-section watchlist-rails-section">
        <GridSkeleton count={10} grid="gr watchlist-gr" showInfo />
      </section>
    </div>
  ),

  collections: () => (
    <div className="main-content content-page">
      <div className="content-page__inner">
        <div className="content-page-header">
          <div className="content-page-header__copy">
            <HeadLine width="min(320px, 65%)" height="clamp(30px, 4vw, 44px)" marginBottom="0.65rem" />
            <HeadLine width="min(420px, 80%)" height="14px" marginBottom="0" />
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="sk" />
          ))}
        </div>
      </div>
    </div>
  ),

  collection: () => (
    <div className="main-content content-page content-page--collection">
      <div className="content-page__inner">
        <div className="sk" />
        <div className="content-page-header">
          <div className="content-page-header__copy">
            <HeadLine width="min(260px, 60%)" height="clamp(30px, 4vw, 44px)" marginBottom="0.5rem" />
            <HeadLine width="140px" height="14px" marginBottom="0" />
          </div>
        </div>
        <div className="home-rails-section content-grid-section">
          <GridSkeleton count={10} showInfo />
        </div>
      </div>
    </div>
  ),

  settings: () => (
    <div className="main-content content-page settings-page">
      <div className="content-page__inner">
        <div className="content-page-header">
          <div className="content-page-header__copy">
            <HeadLine width="min(240px, 45%)" height="clamp(30px, 4vw, 44px)" marginBottom="0.5rem" />
            <HeadLine width="min(360px, 70%)" height="14px" marginBottom="0" />
          </div>
        </div>
        <div className="settings-layout">
          <aside className="settings-rail" aria-hidden="true">
            <div className="settings-nav">
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="sk" />
              ))}
            </div>
          </aside>
          <div className="settings-sections">
            {[0, 1].map((panel) => (
              <div key={panel} className="settings-panel">
                <div>
                  <div className="sk" />
                  <div>
                    <div className="sk" />
                    <div className="sk" />
                  </div>
                </div>
                {[0, 1, 2].map((i) => (
                  <div key={i}>
                    <div>
                      <div className="sk" />
                      <div className="sk" />
                    </div>
                    <div
                      className="sk"

                    />
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  ),
};

export default function RouteFallback({ pathname = "" }) {
  const shape = SHAPES[shapeFor(pathname)] || SHAPES.grid;
  return (
    <div




      aria-busy="true"
    >
      {shape()}
    </div>
  );
}
