import slugify from "slugify";

/**
 * Canonical route registry, semantic path builders, and URL matchers.
 *
 * Legacy URLs (`/mylist`, `/continue-watching`, `/explore/collections`,
 * `/provider/:id`, `/watch/:id` for details) remain supported via route
 * aliases and redirects in `src/app/routes.jsx` so bookmarks never break.
 */
export const ROUTES = Object.freeze({
  HOME: "/",
  DISCOVER: "/discover",
  MOVIES: "/movies",
  SERIES: "/series",
  SERIES_ALIAS: "/shows",
  SEARCH: "/search",
  PROVIDERS: "/providers",
  PROVIDER_DETAIL: "/providers/:providerId",
  LEGACY_PROVIDER: "/provider",
  LEGACY_PROVIDER_DETAIL: "/provider/:providerId",
  CATEGORY: "/category/:name",
  CATEGORY_PLURAL_ALIAS: "/categories/:name",
  GENRE: "/genre/:genre",
  GENRE_PLURAL_ALIAS: "/genres/:genre",
  TITLE: "/title/:id/:slug?",
  WATCH: "/watch/:id/:slug?",
  MOVIE_ALIAS: "/movie/:id/:slug?",
  TV_ALIAS: "/tv/:id/:slug?",
  PERSON: "/person/:id/:slug?",
  WATCHLIST: "/watchlist",
  WATCHLIST_ALIASES: ["/mylist", "/up-next"],
  COLLECTIONS: "/collections",
  COLLECTION_DETAIL: "/collections/:publicId",
  COLLECTION_SINGULAR_ALIAS: "/collection/:publicId",
  LEGACY_PUBLIC_COLLECTION: "/public-collection/:publicId",
  LEGACY_EXPLORE_COLLECTIONS: "/explore/collections",
  LEGACY_EXPLORE: "/explore",
  HISTORY: "/history",
  HISTORY_ALIAS: "/continue-watching",
  SETTINGS: "/settings",
  SETTINGS_ALIAS: "/preferences",
  VERIFY_EMAIL: "/verify-email",
});

const PROVIDER_SLUG_BY_TMDB_ID = Object.freeze({
  350: "apple-tv",
  8: "netflix",
  337: "disney-plus",
  9: "prime-video",
  1899: "max",
  15: "hulu",
  531: "paramount-plus",
  386: "peacock",
  283: "crunchyroll",
  11: "mubi",
  188: "youtube-premium",
});

export function slugForRoute(value, fallback = "title") {
  return slugify(String(value || ""), { lower: true, strict: true }) || fallback;
}

export function resolveTitleRouteId(item) {
  if (!item) return "";
  const mediaType =
    item.mediaType === "tv" || item.type === "tv" || item.isSeries ? "tv" : "movie";
  if (item.tmdbId) {
    return `tmdb-${mediaType}-${item.tmdbId}`;
  }
  const rawId = String(item.id || "");
  if (!rawId) return "";
  if (/^\d+$/.test(rawId) && (item.mediaType === "tv" || item.mediaType === "movie" || item.type === "tv" || item.type === "movie" || item.isSeries != null)) {
    return `tmdb-${mediaType}-${rawId}`;
  }
  return rawId;
}

export function buildTitleHref(item) {
  const id = resolveTitleRouteId(item);
  if (!id) return ROUTES.DISCOVER;
  const slug = slugForRoute(item?.title || item?.name, "title");
  return `/title/${encodeURIComponent(id)}/${slug}`;
}

export function buildWatchHref(item, { season, episode } = {}) {
  const id = resolveTitleRouteId(item);
  if (!id) return ROUTES.DISCOVER;
  const slug = slugForRoute(item?.title || item?.name, "watch");
  const base = `/watch/${encodeURIComponent(id)}/${slug}`;
  const params = new URLSearchParams();
  if (Number(season) > 0) params.set("season", String(Number(season)));
  if (Number(episode) > 0) params.set("episode", String(Number(episode)));
  const qs = params.toString();
  return qs ? `${base}?${qs}` : base;
}

export function buildPersonHref(personOrId, maybeName) {
  const isObj = personOrId && typeof personOrId === "object";
  const id = isObj ? personOrId.id : personOrId;
  if (id == null || id === "") return ROUTES.HOME;
  const name = isObj ? personOrId.name : maybeName;
  const slug = name ? slugForRoute(name, "") : "";
  return slug ? `/person/${encodeURIComponent(String(id))}/${slug}` : `/person/${encodeURIComponent(String(id))}`;
}

export function buildProviderHref(appOrId) {
  if (appOrId && typeof appOrId === "object") {
    if (appOrId.id === "settings") return ROUTES.SETTINGS;
    const slug = appOrId.id || PROVIDER_SLUG_BY_TMDB_ID[appOrId.tmdbProviderId];
    if (slug) return `/providers/${encodeURIComponent(String(slug))}`;
    if (appOrId.tmdbProviderId != null) {
      return `/providers/${encodeURIComponent(String(appOrId.tmdbProviderId))}`;
    }
  }
  const key = String(appOrId || "").trim();
  if (!key) return ROUTES.PROVIDERS;
  if (key === "settings") return ROUTES.SETTINGS;
  const mappedSlug = PROVIDER_SLUG_BY_TMDB_ID[key] || key;
  return `/providers/${encodeURIComponent(mappedSlug)}`;
}

export function buildSearchHref(query = "", category = "all") {
  const params = new URLSearchParams();
  const trimmed = String(query || "").trim();
  if (trimmed) params.set("q", trimmed);
  if (category && category !== "all") params.set("type", String(category));
  const qs = params.toString();
  return qs ? `${ROUTES.SEARCH}?${qs}` : ROUTES.SEARCH;
}

export function buildCategoryHref(name) {
  return `/category/${encodeURIComponent(String(name || "").trim())}`;
}

export function buildGenreHref(genre) {
  return `/genre/${encodeURIComponent(String(genre || "").trim())}`;
}

export function buildCollectionHref(publicId) {
  return `/collections/${encodeURIComponent(String(publicId || "").trim())}`;
}

export function buildSettingsHref(tab) {
  if (!tab) return ROUTES.SETTINGS;
  return `${ROUTES.SETTINGS}?tab=${encodeURIComponent(String(tab))}`;
}

export function isTitleRoute(pathname = "") {
  return (
    pathname.startsWith("/title/") ||
    pathname.startsWith("/watch/") ||
    pathname.startsWith("/movie/") ||
    pathname.startsWith("/tv/")
  );
}

export function isWatchRoute(pathname = "") {
  return pathname.startsWith("/watch/");
}

export function isPersonRoute(pathname = "") {
  return /^\/person(?:\/|$)/.test(pathname);
}

export function isProviderRoute(pathname = "") {
  return /^\/providers?(?:\/|$)/.test(pathname);
}

export function isCollectionsRoute(pathname = "") {
  return (
    pathname === ROUTES.COLLECTIONS ||
    pathname.startsWith("/collections/") ||
    pathname.startsWith("/collection/") ||
    pathname.startsWith("/explore/collections") ||
    pathname.startsWith("/public-collection")
  );
}

export function isTvosViewportRoute(pathname = "") {
  return (
    pathname === ROUTES.HOME ||
    pathname === ROUTES.DISCOVER ||
    pathname === ROUTES.MOVIES ||
    pathname === ROUTES.SERIES ||
    pathname === ROUTES.SERIES_ALIAS ||
    pathname === ROUTES.SEARCH ||
    pathname === ROUTES.SETTINGS ||
    pathname === ROUTES.SETTINGS_ALIAS ||
    pathname === ROUTES.WATCHLIST ||
    ROUTES.WATCHLIST_ALIASES.includes(pathname) ||
    pathname === ROUTES.HISTORY ||
    pathname === ROUTES.HISTORY_ALIAS ||
    isProviderRoute(pathname) ||
    isTitleRoute(pathname) ||
    isPersonRoute(pathname) ||
    pathname.startsWith("/category/") ||
    pathname.startsWith("/categories/") ||
    pathname.startsWith("/genre/") ||
    pathname.startsWith("/genres/")
  );
}
