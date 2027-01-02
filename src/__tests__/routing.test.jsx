import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { HelmetProvider } from "react-helmet-async";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";

import {
  ROUTES,
  buildCategoryHref,
  buildCollectionHref,
  buildGenreHref,
  buildPersonHref,
  buildProviderHref,
  buildSearchHref,
  buildSettingsHref,
  buildTitleHref,
  buildWatchHref,
  isCollectionsRoute,
  isProviderRoute,
  isTitleRoute,
  isTvosViewportRoute,
  isWatchRoute,
} from "../constants/routes";
import { NAV_ITEMS } from "../constants/navigation";
import { pageLoaders } from "../app/routeLoaders";
import { WARM_ORDER, routeLoaderForPath } from "../app/routeWarmup";
import AppRoutes from "../app/routes";
import { PreferencesProvider } from "../context/PreferencesContext";
import { ToastProvider } from "../components/Toast.jsx";
import { buildTitlePath, buildWatchPath } from "../tvos/streamlyBridge";
import { AuthProvider } from "../context/AuthContext.jsx";
import DiscoveryPage from "../pages/DiscoveryPage";
import HomePage from "../pages/HomePage";
import ProviderPage from "../pages/ProviderPage";
import SearchPage from "../pages/SearchPage";
import SettingsPage from "../pages/SettingsPage";

function LocationEcho() {
  const { pathname, search } = useLocation();
  return <div data-testid="location-echo">{`${pathname}${search}`}</div>;
}

describe("route registry & path builders", () => {
  it("builds semantic title, watch, person, provider, search, and settings URLs", () => {
    const movie = { id: "tmdb-movie-27205", tmdbId: 27205, mediaType: "movie", title: "Inception" };
    const show = { id: "tmdb-tv-1396", tmdbId: 1396, mediaType: "tv", title: "Breaking Bad" };

    expect(buildTitleHref(movie)).toBe("/title/tmdb-movie-27205/inception");
    expect(buildWatchHref(movie)).toBe("/watch/tmdb-movie-27205/inception");
    expect(buildWatchHref(show, { season: 2, episode: 4 })).toBe(
      "/watch/tmdb-tv-1396/breaking-bad?season=2&episode=4",
    );

    expect(buildPersonHref({ id: 525, name: "Christopher Nolan" })).toBe(
      "/person/525/christopher-nolan",
    );
    expect(buildPersonHref(525)).toBe("/person/525");

    expect(buildProviderHref(8)).toBe("/providers/netflix");
    expect(buildProviderHref({ id: "apple-tv", tmdbProviderId: 350 })).toBe("/providers/apple-tv");
    expect(buildProviderHref("settings")).toBe(ROUTES.SETTINGS);

    expect(buildSearchHref("blade runner", "movie")).toBe("/search?q=blade+runner&type=movie");
    expect(buildSearchHref("   ")).toBe(ROUTES.SEARCH);
    expect(buildCategoryHref("Sci-Fi Hits")).toBe("/category/Sci-Fi%20Hits");
    expect(buildGenreHref("Action")).toBe("/genre/Action");
    expect(buildCollectionHref("pub-123")).toBe("/collections/pub-123");
    expect(buildSettingsHref("playback")).toBe("/settings?tab=playback");
  });

  it("matches title, watch, provider, collection, and tvOS viewport routes uniformly", () => {
    expect(isTitleRoute("/title/tmdb-movie-1/a")).toBe(true);
    expect(isTitleRoute("/watch/tmdb-movie-1/a")).toBe(true);
    expect(isWatchRoute("/watch/tmdb-movie-1/a")).toBe(true);
    expect(isWatchRoute("/title/tmdb-movie-1/a")).toBe(false);

    expect(isProviderRoute("/providers")).toBe(true);
    expect(isProviderRoute("/providers/netflix")).toBe(true);
    expect(isProviderRoute("/provider/8")).toBe(true);
    expect(isCollectionsRoute("/collections")).toBe(true);
    expect(isCollectionsRoute("/collections/abc")).toBe(true);
    expect(isCollectionsRoute("/explore/collections")).toBe(true);

    expect(isTvosViewportRoute(ROUTES.DISCOVER)).toBe(true);
    expect(isTvosViewportRoute("/providers/netflix")).toBe(true);
    expect(isTvosViewportRoute("/title/tmdb-movie-1/a")).toBe(true);
    expect(isTvosViewportRoute("/watch/tmdb-tv-2/b")).toBe(true);
    // Legacy aliases must keep the tvOS shell during the redirect frame on a
    // cold load; otherwise the web Header/Footer flash before Navigate fires.
    expect(isTvosViewportRoute("/shows")).toBe(true);
    expect(isTvosViewportRoute("/mylist")).toBe(true);
    expect(isTvosViewportRoute("/up-next")).toBe(true);
    expect(isTvosViewportRoute("/preferences")).toBe(true);
    expect(isTvosViewportRoute("/continue-watching")).toBe(true);
    expect(isTvosViewportRoute("/categories/action")).toBe(true);
    expect(isTvosViewportRoute("/genres/drama")).toBe(true);
    expect(isTvosViewportRoute("/collections")).toBe(false);
    expect(isTvosViewportRoute("/verify-email")).toBe(false);
  });

  it("wires streamlyBridge, NAV_ITEMS, and routeWarmup consistently", () => {
    const show = { tmdbId: 95396, mediaType: "tv", title: "Severance" };
    expect(buildTitlePath(show).path).toBe("/title/tmdb-tv-95396/severance");
    expect(buildWatchPath(show).path).toBe("/watch/tmdb-tv-95396/severance");

    const rawCard = { id: 1003596, mediaType: "movie", title: "Avengers: Doomsday" };
    const built = buildTitlePath(rawCard);
    expect(built.path).toBe("/title/tmdb-movie-1003596/avengers-doomsday");
    expect(built.state.item.tmdbId).toBe(1003596);
    expect(built.state.item.id).toBe("tmdb-movie-1003596");
    expect(built.state.movie.id).toBe("tmdb-movie-1003596");
    const builtWatch = buildWatchPath(rawCard);
    expect(builtWatch.path).toBe("/watch/tmdb-movie-1003596/avengers-doomsday");
    expect(builtWatch.state.item.tmdbId).toBe(1003596);

    const moviesNav = NAV_ITEMS.find((i) => i.id === "movies");
    const showsNav = NAV_ITEMS.find((i) => i.id === "shows");
    expect(moviesNav.match("/title/tmdb-movie-1/x")).toBe(true);
    expect(showsNav.match("/title/tmdb-tv-2/y")).toBe(true);
    expect(showsNav.match("/watch/tmdb-tv-2/y")).toBe(true);

    expect(routeLoaderForPath("/discover")).toBe(pageLoaders.discovery);
    expect(routeLoaderForPath("/providers/netflix")).toBe(pageLoaders.provider);
    expect(routeLoaderForPath("/title/tmdb-movie-1/x")).toBe(pageLoaders.titleDetails);
    expect(routeLoaderForPath("/explore/collections")).toBe(pageLoaders.exploreCollections);
    expect(routeLoaderForPath("/continue-watching")).toBe(pageLoaders.history);
    expect(WARM_ORDER).toContain(pageLoaders.provider);
  });
});

describe("route behavior & page wiring", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn(() => Promise.reject(new Error("offline"))));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it.each([
    ["/mylist", "/watchlist"],
    ["/up-next", "/watchlist"],
    ["/continue-watching", "/history"],
    ["/shows", "/series"],
    ["/explore/collections", "/collections"],
    ["/preferences", "/settings"],
    ["/provider/8", "/providers/netflix"],
    ["/collection/abc", "/collections/abc"],
    ["/public-collection/abc", "/collections/abc"],
    ["/movie/27205/inception", "/title/tmdb-movie-27205/inception"],
  ])("redirects legacy alias %s -> %s", async (from, expected) => {
    render(
      <HelmetProvider>
        <MemoryRouter initialEntries={[from]}>
          <AppRoutes />
          <LocationEcho />
        </MemoryRouter>
      </HelmetProvider>,
    );
    expect(screen.getByTestId("location-echo").textContent).toBe(expected);
  });

  it("honors Movies vs Series tabs in DiscoveryPage", async () => {
    render(
      <HelmetProvider>
        <MemoryRouter initialEntries={[ROUTES.SERIES]}>
          <Routes>
            <Route path={ROUTES.SERIES} element={<DiscoveryPage key="series" mode="series" />} />
          </Routes>
        </MemoryRouter>
      </HelmetProvider>,
    );
    const tvTab = screen.getByRole("button", { name: "TV Shows" });
    expect(tvTab.getAttribute("data-selected")).toBe("true");
    // Dynamic rails load async from TMDB; in this offline test the shell still
    // renders the provider/discover nav and settles to an empty/error state.
    expect(await screen.findByText("No titles found")).toBeTruthy();
  });

  /* The Home dock/grid must open Settings and every provider as a real route. */
  it.each([
    ["Netflix", "/providers/netflix"],
    ["Settings", "/settings"],
  ])("opens the %s tile from Home at %s", async (tile, expected) => {
    render(
      <HelmetProvider>
        <MemoryRouter initialEntries={["/"]}>
          <AuthProvider>
            <Routes>
              <Route path={ROUTES.HOME} element={<HomePage />} />
              <Route path={ROUTES.PROVIDER_DETAIL} element={<div>provider</div>} />
              <Route path={ROUTES.SETTINGS} element={<div>settings</div>} />
            </Routes>
          </AuthProvider>
          <LocationEcho />
        </MemoryRouter>
      </HelmetProvider>,
    );

    const targets = await screen.findAllByRole("link", { name: tile });
    fireEvent.click(targets[0]);
    expect(screen.getByTestId("location-echo").textContent).toBe(expected);
  });

  it("404s an unknown provider slug instead of showing another provider", async () => {
    render(
      <HelmetProvider>
        <MemoryRouter initialEntries={["/providers/not-a-provider"]}>
          <Routes>
            <Route path={ROUTES.PROVIDER_DETAIL} element={<ProviderPage />} />
          </Routes>
        </MemoryRouter>
      </HelmetProvider>,
    );

    expect(
      await screen.findByText("This page is off the map"),
    ).toBeInTheDocument();
  });

  it("hydrates SearchPage input from ?q= URL parameter and SettingsPage from ?tab=", () => {
    const { unmount } = render(
      <HelmetProvider>
        <MemoryRouter initialEntries={["/search?q=interstellar"]}>
          <Routes>
            <Route path={ROUTES.SEARCH} element={<SearchPage />} />
          </Routes>
        </MemoryRouter>
      </HelmetProvider>,
    );
    expect(screen.getByRole("searchbox").value).toBe("interstellar");
    unmount();

    render(
      <HelmetProvider>
        <MemoryRouter initialEntries={["/settings?tab=playback"]}>
          <PreferencesProvider>
            <ToastProvider>
              <Routes>
                <Route path={ROUTES.SETTINGS} element={<SettingsPage />} />
              </Routes>
            </ToastProvider>
          </PreferencesProvider>
        </MemoryRouter>
      </HelmetProvider>,
    );
    expect(screen.getByRole("heading", { name: "Playback" })).toBeTruthy();
  });
});
