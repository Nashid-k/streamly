import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

import { APPS } from "../../tvos/data/apps";
import { FocusProvider } from "../../tvos/focus/FocusManager";
import { ProviderApp } from "../../tvos/components/ProviderApp";
import { HomeScreen } from "../../tvos/components/HomeScreen";
import { SearchInterface } from "../../tvos/components/SearchInterface";
import {
  TvSkeletonHero,
  TvSkeletonPosterGrid,
  TvSkeletonPosterRail,
} from "../../tvos/components/TvSkeleton";

/* ── tvOS skeletons ────────────────────────────────────────────────────────
   Loading surfaces are part of the product, not a blank gap: every fetch-driven
   tvOS page must paint a shaped placeholder and stop painting it when the data
   (or a failure) lands. */

const mocks = vi.hoisted(() => ({
  fetchProviderCatalog: vi.fn(),
  fetchTrendingAll: vi.fn(),
  searchTmdbMulti: vi.fn(),
  searchTmdbPeople: vi.fn(),
  searchMusicTracks: vi.fn(),
  buildCatalogRail: vi.fn(),
  buildProviderRailBlueprints: vi.fn(),
  buildHomeRailBlueprints: vi.fn(),
  fetchCatalogRailPage: vi.fn(),
}));

vi.mock("../../tvos/services/tmdb", () => ({
  fetchProviderCatalog: mocks.fetchProviderCatalog,
  fetchTrendingAll: mocks.fetchTrendingAll,
  searchTmdbMulti: mocks.searchTmdbMulti,
  searchTmdbPeople: mocks.searchTmdbPeople,
  buildCatalogRail: mocks.buildCatalogRail,
  buildProviderRailBlueprints: mocks.buildProviderRailBlueprints,
  buildHomeRailBlueprints: mocks.buildHomeRailBlueprints,
  fetchCatalogRailPage: mocks.fetchCatalogRailPage,
}));

vi.mock("../../tvos/services/music", () => ({
  searchMusicTracks: mocks.searchMusicTracks,
}));

describe("TvSkeleton primitives", () => {
  it("renders a labelled, busy hero with its action placeholders", () => {
    render(<TvSkeletonHero label="Loading featured titles" />);

    const hero = screen.getByLabelText("Loading featured titles");
    expect(hero).toHaveClass("tvos-skel-hero");
    expect(hero).toHaveAttribute("aria-busy", "true");
    expect(hero.querySelector(".tvos-skel-hero__title")).toBeTruthy();
    expect(hero.querySelectorAll(".tvos-skel-hero__pill")).toHaveLength(2);
    expect(hero.querySelector(".tvos-skel-hero__circle")).toBeTruthy();
  });

  it("renders the requested number of rail and grid cards", () => {
    const { container } = render(
      <>
        <TvSkeletonPosterRail count={4} label="Loading rail" />
        <TvSkeletonPosterGrid count={7} label="Loading grid" />
      </>,
    );

    expect(container.querySelectorAll(".tvos-skel-rail__row .tvos-skel-card")).toHaveLength(4);
    expect(container.querySelectorAll(".tvos-skel-grid .tvos-skel-card")).toHaveLength(7);
  });
});

describe("ProviderApp loading state", () => {
  it("paints skeleton hero and rail placeholders until catalog rails land", async () => {
    let resolveRail;
    const railPromise = new Promise((resolve) => {
      resolveRail = resolve;
    });
    mocks.buildProviderRailBlueprints.mockReset().mockReturnValue([
      {
        id: "p-1-movies",
        title: "Popular Movies on " + APPS[0].name,
        subtitle: "Top picks",
        query: { kind: "discover", mediaType: "movie", providerId: APPS[0].tmdbProviderId, providerName: APPS[0].name, sortBy: "popularity.desc" },
      },
    ]);
    mocks.buildCatalogRail.mockReset().mockImplementation(() => railPromise);
    mocks.fetchCatalogRailPage.mockReset().mockResolvedValue({ items: [], page: 1, hasMore: false });

    render(
      <FocusProvider initialScope="app-provider">
        <ProviderApp
          app={APPS[0]}
          onPlayMedia={vi.fn()}
          onMoreInfo={vi.fn()}
          onOpenSearch={vi.fn()}
          onClose={vi.fn()}
        />
      </FocusProvider>,
    );

    expect(screen.getByLabelText(`Loading ${APPS[0].name} catalog`)).toHaveClass("tvos-skel-hero");
    expect(screen.getByLabelText(`Loading ${APPS[0].name} titles`)).toBeInTheDocument();

    resolveRail({
      id: "p-1-movies",
      title: "Popular Movies on " + APPS[0].name,
      subtitle: "Top picks",
      page: 1,
      hasMore: false,
      mediaType: "movie",
      query: { kind: "discover", mediaType: "movie", providerId: APPS[0].tmdbProviderId, providerName: APPS[0].name, sortBy: "popularity.desc" },
      items: [
        {
          id: 1,
          mediaType: "movie",
          title: "Loaded Movie",
          overview: "A movie.",
          backdropUrl: "https://image.tmdb.org/t/p/w1280/x.jpg",
          posterUrl: "https://image.tmdb.org/t/p/w500/x.jpg",
          voteAverage: 8,
          releaseYear: "2026",
        },
      ],
    });

    const titles = await screen.findAllByText("Loaded Movie");
    expect(titles.length).toBeGreaterThan(0);
    expect(document.querySelector(".tvos-skel-hero")).toBeNull();
  });
});

describe("SearchInterface loading state", () => {
  it("paints a poster grid before the first search response", () => {
    mocks.searchTmdbMulti.mockReset().mockReturnValue(new Promise(() => {}));
    mocks.searchTmdbPeople.mockReset().mockReturnValue(new Promise(() => {}));
    mocks.searchMusicTracks.mockReset().mockReturnValue(new Promise(() => {}));

    render(
      <FocusProvider initialScope="search">
        <SearchInterface
          onOpenApp={vi.fn()}
          onMoreInfo={vi.fn()}
          onPlayMedia={vi.fn()}
          onClose={vi.fn()}
        />
      </FocusProvider>,
    );

    expect(screen.getByLabelText("Searching movies and series")).toHaveClass(
      "tvos-skel-grid-wrap",
    );
  });
});

describe("HomeScreen loading state", () => {
  it("shows the hero skeleton and rail skeletons before catalog answers", async () => {
    let resolveCatalog;
    mocks.fetchProviderCatalog.mockReset().mockReturnValue(
      new Promise((resolve) => {
        resolveCatalog = resolve;
      }),
    );
    mocks.buildHomeRailBlueprints.mockReset().mockReturnValue([
      {
        id: "home-trending-all",
        title: "Trending Now",
        subtitle: "What everyone is watching this week",
        query: { kind: "trending", mediaType: "all", timeWindow: "week" },
      },
    ]);
    mocks.buildCatalogRail.mockReset().mockReturnValue(new Promise(() => {}));

    render(
      <FocusProvider initialScope="home">
        <HomeScreen
          activeProfile={{ id: "u1", name: "Viewer", initials: "VW", accent: "#0a84ff" }}
          onOpenApp={vi.fn()}
          onPlayTopShelf={vi.fn()}
          onMoreInfoTopShelf={vi.fn()}
          onOpenSearch={vi.fn()}
          onOpenControlCenter={vi.fn()}
        />
      </FocusProvider>,
    );

    expect(screen.getByLabelText("Loading featured titles")).toHaveClass("tvos-skel-hero");
    // Dynamic home rails render 4 placeholder rails while the first blueprints load.
    expect(document.querySelectorAll(".tvos-skel-rail").length).toBeGreaterThanOrEqual(1);

    resolveCatalog({
      tv: [],
      movies: [],
      featured: [
        {
          id: 603,
          mediaType: "movie",
          title: "The Matrix",
          overview: "Follow the white rabbit.",
          backdropUrl: "https://image.tmdb.org/t/p/w1280/matrix.jpg",
          posterUrl: null,
          voteAverage: 8.2,
          releaseYear: "1999",
        },
      ],
    });

    expect(
      await screen.findByRole("heading", { name: "The Matrix", level: 1 }),
    ).toBeInTheDocument();
    expect(screen.queryByLabelText("Loading featured titles")).toBeNull();
  });
});
