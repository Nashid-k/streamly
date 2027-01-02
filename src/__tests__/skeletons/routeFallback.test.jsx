import { describe, expect, it } from "vitest";
import { render } from "@testing-library/react";
import RouteFallback, { shapeFor } from "../../components/RouteFallback";

/* ── Route-level skeleton contract ────────────────────────────────────────
   The Suspense fallback is the first paint on a hard refresh and on a chunk
   miss. It must be shaped like the page that replaces it, not like the retired
   2.0 web shell, or the swap reads as a layout jump. */

describe("RouteFallback shapeFor", () => {
  it.each([
    ["/", "home"],
    ["/discover", "provider"],
    ["/movies", "provider"],
    ["/series", "provider"],
    ["/shows", "provider"],
    ["/providers", "provider"],
    ["/providers/netflix", "provider"],
    ["/search", "search"],
    ["/settings", "settings"],
    ["/preferences", "settings"],
    ["/watchlist", "watchlist"],
    ["/mylist", "watchlist"],
    ["/up-next", "watchlist"],
    ["/history", "history"],
    ["/continue-watching", "history"],
    ["/collections", "collections"],
    ["/explore", "collections"],
    ["/explore/collections", "collections"],
    ["/collections/abc", "collection"],
    ["/collection/abc", "collection"],
    ["/category/action", "category"],
    ["/categories/action", "category"],
    ["/genre/drama", "genre"],
    ["/genres/drama", "genre"],
    ["/title/tmdb-movie-1/inception", "details"],
    ["/watch/tmdb-movie-1/inception", "details"],
    ["/movie/1/inception", "details"],
    ["/tv/2/severance", "details"],
    ["/person/1190668/timothee-chalamet", "person"],
    ["/no-such-page", "notfound"],
  ])("maps %s to the %s skeleton", (pathname, expected) => {
    expect(shapeFor(pathname)).toBe(expected);
  });

  it("ignores a trailing slash on a route path", () => {
    expect(shapeFor("/movies/")).toBe("provider");
    expect(shapeFor("/settings/")).toBe("settings");
  });
});

describe("RouteFallback rendering", () => {
  it.each([
    ["/", "home", ".st-hero"],
    ["/discover", "provider", ".st-media-grid"],
    ["/search", "search", ".st-media-grid"],
    ["/settings", "settings", ".st-settings-layout"],
    ["/watchlist", "watchlist", ".st-media-grid"],
    ["/history", "history", ".st-media-grid"],
    ["/collections", "collections", ".st-collections-grid"],
    ["/collections/abc", "collection", ".st-media-grid"],
    ["/category/action", "category", ".st-media-grid"],
    ["/genre/drama", "genre", ".st-media-grid"],
    ["/title/tmdb-movie-1/inception", "details", ".st-hero"],
    ["/person/1190668/timothee-chalamet", "person", ".st-page-container"],
    ["/no-such-page", "notfound", ".st-empty-state"],
  ])("paints the matching surface for %s", (pathname, shape, selector) => {
    const { container } = render(<RouteFallback pathname={pathname} />);
    expect(container.querySelector(selector)).toBeTruthy();
    expect(
      container.querySelector(`.st-route-fallback[data-fallback-shape='${shape}'][aria-busy='true']`),
    ).toBeTruthy();
  });
});
