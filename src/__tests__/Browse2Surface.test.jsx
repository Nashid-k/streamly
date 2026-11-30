import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { render } from "@testing-library/react";
import RouteFallback from "../components/RouteFallback";

const src = (rel) => readFileSync(join(process.cwd(), "src", rel), "utf8");

describe("Browse & My List 2.0 surface", () => {
  it("renders scene-matched 2.0 fallback shells inside .home-rails-section for /movies, /series, and /watchlist", () => {
    const movies = render(<RouteFallback pathname="/movies" />);
    expect(movies.container.querySelector(".hero.sk-hero.hero-container--browse[data-sk-scene='movies']")).not.toBeNull();
    expect(movies.container.querySelector(".home-rails-section > .gr.discovery-gr")).not.toBeNull();

    const series = render(<RouteFallback pathname="/series" />);
    expect(series.container.querySelector(".hero.sk-hero.hero-container--browse[data-sk-scene='series']")).not.toBeNull();
    expect(series.container.querySelector(".home-rails-section > .gr.discovery-gr")).not.toBeNull();

    const list = render(<RouteFallback pathname="/watchlist" />);
    expect(list.container.querySelector("[data-sk-scene='list'] .home-rails-section > .gr.watchlist-gr")).not.toBeNull();
  });

  it("mounts DiscoveryPage and WatchlistPage onto HomeCard, HomeRail, and .gr shelves", () => {
    const discoveryPage = src("pages/DiscoveryPage.jsx");
    const watchlistPage = src("pages/WatchlistPage.jsx");

    expect(discoveryPage).toContain('detailToken={`discover:${cfg.mediaType}:${index}:${movie.id}`}');
    expect(discoveryPage).toContain("className=\"home-rails-section discovery-rails-section\"");
    expect(discoveryPage).toContain("className=\"gr discovery-gr\"");
    expect(discoveryPage).toContain("HomeRail");
    expect(discoveryPage).toContain("HomeSkeletonRail");

    expect(watchlistPage).toContain("className=\"home-rails-section watchlist-rails-section\"");
    expect(watchlistPage).toContain("className=\"gr watchlist-gr\"");
    expect(watchlistPage).toContain("HomeCard");
    expect(watchlistPage).toContain("BrowseBanner");
  });

  it("keeps docked filters and bulk selection bars clear above the bottom pill nav #tb", () => {
    const discoveryCss = src("styles/discovery.css");
    const homeCss = src("styles/home.css");

    expect(discoveryCss).toMatch(/\.discover-filters-dock,\s*\.pinned-filters\s*\{[^}]*bottom:\s*calc\(80px \+ env\(safe-area-inset-bottom, 0px\)\)/);
    expect(discoveryCss).toMatch(/\.wl-select-bar\s*\{[^}]*bottom:\s*calc\(80px \+ env\(safe-area-inset-bottom, 0px\)\)/);
    expect(homeCss).toContain(".home-rails-section .gr .cw");
    expect(homeCss).toContain('.home-rails-section .home-rail--skeleton[data-wide="true"]');
  });
});
