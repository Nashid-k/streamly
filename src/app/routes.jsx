import { Suspense, lazy } from "react";
import { Routes, Route, Navigate, useLocation, useParams } from "react-router-dom";
import ErrorBoundary from "../components/ErrorBoundary";
import RouteFallback from "../components/RouteFallback";
import {
  ROUTES,
  buildCategoryHref,
  buildCollectionHref,
  buildGenreHref,
  buildProviderHref,
  buildTitleHref,
} from "../constants/routes";
import { pageLoaders } from "./routeLoaders";

// Every lazy route pulls its chunk through routeLoaders.js, so the idle/link
// warm-up in routeWarmup.js can import the SAME module ahead of the click —
// the Suspense fallback then never appears for a warmed route.
const HomePage = lazy(pageLoaders.home);
const DiscoveryPage = lazy(pageLoaders.discovery);
const TitleDetails = lazy(pageLoaders.titleDetails);
const PersonDetails = lazy(pageLoaders.personDetails);
const SearchPage = lazy(pageLoaders.search);
const CategoryPage = lazy(pageLoaders.category);
const GenrePage = lazy(pageLoaders.genre);
const WatchlistPage = lazy(pageLoaders.watchlist);
const ExploreCollectionsPage = lazy(pageLoaders.exploreCollections);
const PublicCollectionPage = lazy(pageLoaders.publicCollection);
const HistoryPage = lazy(pageLoaders.history);
const SettingsPage = lazy(pageLoaders.settings);
const ProviderPage = lazy(pageLoaders.provider);
const MusicPage = lazy(pageLoaders.music);
const NotFoundPage = lazy(pageLoaders.notFound);
// Not lazy, unlike its neighbours: this page is the first paint after clicking a
// link in an email, and a second Suspense flash before "Confirm my email" is
// pure latency on the one screen that has to land.
import VerifyEmailPage from "../pages/VerifyEmailPage";

function ParamRedirect({ param = "id", build }) {
  const params = useParams();
  const { search, hash } = useLocation();
  const target = build(params[param] || "");
  return <Navigate to={`${target}${search}${hash}`} replace />;
}

function LegacyMediaRedirect({ mediaType }) {
  const { id, slug } = useParams();
  const { search, hash } = useLocation();
  const raw = String(id || "");
  const normalizedId = raw.startsWith("tmdb-") ? raw : `tmdb-${mediaType}-${raw}`;
  const path = buildTitleHref({ id: normalizedId, title: slug || "title" });
  return <Navigate to={`${path}${search}${hash}`} replace />;
}

/* Routes wrapped in a route-keyed ErrorBoundary + Suspense so a page that
   crashes shows the fallback once but recovers automatically the moment the
   user navigates (without requiring a hard reload). */
function AppRoutes() {
  const location = useLocation();
  return (
    <ErrorBoundary key={location.pathname}>
      <Suspense fallback={<RouteFallback pathname={location.pathname} />}>
        <Routes>
          <Route path={ROUTES.HOME} element={<HomePage filter="all" />} />
          <Route path={ROUTES.DISCOVER} element={<DiscoveryPage key="discover" mode="all" />} />
          <Route path={ROUTES.SERIES} element={<DiscoveryPage key="series" mode="series" />} />
          <Route path={ROUTES.MOVIES} element={<DiscoveryPage key="movies" mode="movies" />} />
          <Route path={ROUTES.SEARCH} element={<SearchPage />} />
          <Route path={ROUTES.MUSIC} element={<MusicPage />} />

          {/* Streaming providers (canonical slugged `/providers/:providerId`, legacy `/provider` kept alive) */}
          <Route path={ROUTES.PROVIDERS} element={<ProviderPage />} />
          <Route path={ROUTES.PROVIDER_DETAIL} element={<ProviderPage />} />
          <Route path={ROUTES.LEGACY_PROVIDER} element={<Navigate to={ROUTES.PROVIDERS} replace />} />
          <Route
            path={ROUTES.LEGACY_PROVIDER_DETAIL}
            element={<ParamRedirect param="providerId" build={buildProviderHref} />}
          />

          {/* Browse & Editorial Collections */}
          <Route path={ROUTES.CATEGORY} element={<CategoryPage />} />
          <Route
            path={ROUTES.CATEGORY_PLURAL_ALIAS}
            element={<ParamRedirect param="name" build={buildCategoryHref} />}
          />
          <Route path={ROUTES.GENRE} element={<GenrePage />} />
          <Route
            path={ROUTES.GENRE_PLURAL_ALIAS}
            element={<ParamRedirect param="genre" build={buildGenreHref} />}
          />

          {/* Title Details & Direct Player Watch Routes */}
          <Route path={ROUTES.TITLE} element={<TitleDetails />} />
          <Route path={ROUTES.WATCH} element={<TitleDetails />} />
          <Route path={ROUTES.MOVIE_ALIAS} element={<LegacyMediaRedirect mediaType="movie" />} />
          <Route path={ROUTES.TV_ALIAS} element={<LegacyMediaRedirect mediaType="tv" />} />
          <Route path={ROUTES.PERSON} element={<PersonDetails />} />

          {/* Library & Public Collections */}
          <Route path={ROUTES.WATCHLIST} element={<WatchlistPage />} />
          <Route path={ROUTES.COLLECTIONS} element={<ExploreCollectionsPage />} />
          <Route path={ROUTES.COLLECTION_DETAIL} element={<PublicCollectionPage />} />
          <Route
            path={ROUTES.COLLECTION_SINGULAR_ALIAS}
            element={<ParamRedirect param="publicId" build={buildCollectionHref} />}
          />
          {/* Older shared links used /public-collection/:id; the registry,
              matcher and skeleton already promise it, so resolve it to the
              canonical /collections/:id instead of a 404. */}
          <Route
            path={ROUTES.LEGACY_PUBLIC_COLLECTION}
            element={<ParamRedirect param="publicId" build={buildCollectionHref} />}
          />
          <Route path={ROUTES.HISTORY} element={<HistoryPage />} />
          <Route path={ROUTES.SETTINGS} element={<SettingsPage />} />
          {/* Lands from the emailed link, usually in a cold tab. Deliberately
              NOT lazy: it is a bare confirm button with no page data behind it,
              and a second Suspense flash before the user can click "Verify" is
              pure latency. */}
          <Route path={ROUTES.VERIFY_EMAIL} element={<VerifyEmailPage />} />

          {/* Semantic aliases & legacy redirects */}
          <Route path={ROUTES.SERIES_ALIAS} element={<Navigate to={ROUTES.SERIES} replace />} />
          {ROUTES.WATCHLIST_ALIASES.map((alias) => (
            <Route key={alias} path={alias} element={<Navigate to={ROUTES.WATCHLIST} replace />} />
          ))}
          <Route path={ROUTES.HISTORY_ALIAS} element={<Navigate to={ROUTES.HISTORY} replace />} />
          <Route
            path={ROUTES.LEGACY_EXPLORE_COLLECTIONS}
            element={<Navigate to={ROUTES.COLLECTIONS} replace />}
          />
          <Route
            path={ROUTES.LEGACY_EXPLORE}
            element={<Navigate to={ROUTES.COLLECTIONS} replace />}
          />
          <Route path={ROUTES.SETTINGS_ALIAS} element={<Navigate to={ROUTES.SETTINGS} replace />} />

          {/* Unknown path: an unmatched <Routes> renders NOTHING, so a stale
              bookmarked link lands on a blank screen. Surface it honestly — a
              full ambient 404 with a way Home/Back and a search box. */}
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Suspense>
    </ErrorBoundary>
  );
}

export default AppRoutes;