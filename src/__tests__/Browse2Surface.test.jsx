import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { render } from "@testing-library/react";
import RouteFallback from "../components/RouteFallback";

const src = (rel) => readFileSync(join(process.cwd(), "src", rel), "utf8");

describe("Browse & App 2.0 surface", () => {
  it("renders scene-matched 2.0 fallback shells inside .home-rails-section for all routes", () => {
    const movies = render(<RouteFallback pathname="/movies" />);
    expect(movies.container.querySelector(".hero.sk-hero.hero-container--browse[data-sk-scene='movies']")).not.toBeNull();
    expect(movies.container.querySelector(".home-rails-section > .gr.discovery-gr")).not.toBeNull();

    const series = render(<RouteFallback pathname="/series" />);
    expect(series.container.querySelector(".hero.sk-hero.hero-container--browse[data-sk-scene='series']")).not.toBeNull();
    expect(series.container.querySelector(".home-rails-section > .gr.discovery-gr")).not.toBeNull();

    const list = render(<RouteFallback pathname="/watchlist" />);
    expect(list.container.querySelector("[data-sk-scene='list'] .home-rails-section > .gr.watchlist-gr")).not.toBeNull();

    const person = render(<RouteFallback pathname="/person/1" />);
    expect(person.container.querySelector(".home-rails-section.content-grid-section > .gr")).not.toBeNull();

    const search = render(<RouteFallback pathname="/search" />);
    expect(search.container.querySelector(".home-rails-section.content-grid-section > .gr.search-results-grid")).not.toBeNull();

    const genre = render(<RouteFallback pathname="/genre/action" />);
    expect(genre.container.querySelector(".home-rails-section.content-grid-section > .gr")).not.toBeNull();

    const collection = render(<RouteFallback pathname="/collections/c1" />);
    expect(collection.container.querySelector(".home-rails-section.content-grid-section > .gr")).not.toBeNull();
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

  it("mounts Search, Genre, Category, History, Person, PublicCollection, and DiscoveryRails onto HomeCard 2.0", () => {
    for (const rel of [
      "pages/SearchPage.jsx",
      "pages/GenrePage.jsx",
      "pages/CategoryPage.jsx",
      "pages/HistoryPage.jsx",
      "pages/PersonDetailsPage.jsx",
      "pages/PublicCollectionPage.jsx",
      "components/DiscoveryRails.jsx",
    ]) {
      const code = src(rel);
      expect(code).toContain("HomeCard");
      expect(code).toContain("home-rails-section");
    }

    const pagesDir = join(process.cwd(), "src", "pages");
    for (const file of readdirSync(pagesDir)) {
      if (!file.endsWith(".jsx")) continue;
      const code = src(`pages/${file}`);
      expect(code).not.toMatch(/import\s+MovieCard\b/);
    }
  });

  it("keeps docked filters and bulk selection bars clear above the bottom pill nav #tb and upgrades 2.0 glass surfaces", () => {
    const discoveryCss = src("styles/discovery.css");
    const homeCss = src("styles/home.css");
    const modalsCss = src("styles/modals.css");
    const searchCss = src("styles/search.css");
    const settingsUiCss = src("styles/settings-ui.css");
    const providerCss = src("styles/provider.css");

    expect(discoveryCss).toMatch(/\.discover-filters-dock,\s*\.pinned-filters\s*\{[^}]*bottom:\s*calc\(80px \+ env\(safe-area-inset-bottom, 0px\)\)/);
    expect(discoveryCss).toMatch(/\.wl-select-bar\s*\{[^}]*bottom:\s*calc\(80px \+ env\(safe-area-inset-bottom, 0px\)\)/);
    expect(discoveryCss).toMatch(/\.discovery-menu\.discovery-menu--2\s*\{[^}]*position:\s*absolute;[^}]*overflow-y:\s*auto;/);
    expect(homeCss).toContain(".home-rails-section .gr .cw");
    expect(homeCss).toContain('.home-rails-section .home-rail--skeleton[data-wide="true"]');

    expect(modalsCss).toMatch(/\.title-info-play\s*\{[^}]*background:\s*#ffffff;/);
    expect(searchCss).not.toMatch(/#95ff50|#5ce21c/i);
    expect(settingsUiCss).toContain(".discovery-menu.settings-dropdown");
    expect(providerCss).toMatch(/\.provider-toggle button\.is-active\s*\{[^}]*background:\s*#ffffff;/);
    expect(src("styles/tokens.css")).toMatch(/--btn-bg:\s*rgba\(242,\s*242,\s*242,\s*0\.96\);/);
    expect(src("styles/tokens.css")).toMatch(/--gutter:\s*clamp\(20px,\s*4\.5vw,\s*76px\)/);

    const detailCss = src("styles/detail.css");
    expect(detailCss).toMatch(/\.dp \.eps-s\s*\{[^}]*width:\s*100%;[^}]*max-width:\s*none;/);
    expect(detailCss).toMatch(/\.dp \.cast\s*\{[^}]*list-style:\s*none;/);
    expect(discoveryCss).toMatch(/\.discover-filters-dock,\s*\.pinned-filters\s*\{[^}]*width:\s*max-content;/);
    expect(discoveryCss).toMatch(/\.discover-filters-dock \.filter-bar,\s*\.pinned-filters \.filter-bar\s*\{[^}]*flex-wrap:\s*nowrap;/);
    expect(discoveryCss).toMatch(/\.discovery-grid-section\s*\{[^}]*padding-left:\s*0;[^}]*padding-right:\s*0;/);
    expect(src("styles/header.css")).toContain(".header-row.scrolled::before");
  });
});
