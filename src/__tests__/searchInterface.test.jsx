import { describe, expect, it, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

import { FocusProvider } from "../tvos/focus/FocusManager";
import { SearchInterface } from "../tvos/components/SearchInterface";

const mocks = vi.hoisted(() => ({
  searchTmdbMulti: vi.fn(),
  searchTmdbPeople: vi.fn(),
  searchMusicTracks: vi.fn(),
}));

vi.mock("../tvos/services/tmdb", () => ({
  searchTmdbMulti: mocks.searchTmdbMulti,
  searchTmdbPeople: mocks.searchTmdbPeople,
}));

vi.mock("../tvos/services/music", () => ({
  searchMusicTracks: mocks.searchMusicTracks,
}));

const SAMPLE_TITLES = [
  {
    id: 438631,
    mediaType: "movie",
    title: "Dune",
    overview: "Paul Atreides leads nomadic tribes in a battle for Arrakis.",
    backdropUrl: "https://image.tmdb.org/t/p/w1280/dune-bg.jpg",
    posterUrl: "https://image.tmdb.org/t/p/w500/dune.jpg",
    voteAverage: 7.8,
    releaseYear: "2021",
  },
  {
    id: 693134,
    mediaType: "movie",
    title: "Dune: Part Two",
    overview: "Paul unites with Chani and the Fremen on a warpath of revenge.",
    backdropUrl: "https://image.tmdb.org/t/p/w1280/dune2-bg.jpg",
    posterUrl: "https://image.tmdb.org/t/p/w500/dune2.jpg",
    voteAverage: 8.3,
    releaseYear: "2024",
  },
];

const SAMPLE_PEOPLE = [
  {
    id: 1190668,
    name: "Timothée Chalamet",
    department: "Acting",
    profileUrl: "https://image.tmdb.org/t/p/w185/timothee.jpg",
    knownFor: "Dune · Wonka",
  },
];

function renderSearch(props = {}) {
  const onOpenApp = vi.fn();
  const onMoreInfo = vi.fn();
  const onPlayMedia = vi.fn();
  const onOpenPerson = vi.fn();
  const onBrowseGenre = vi.fn();
  const onAddSearch = vi.fn();
  const onRemoveSearch = vi.fn();
  const onClearSearchHistory = vi.fn();
  const onClose = vi.fn();

  const utils = render(
    <FocusProvider initialScope="search">
      <SearchInterface
        onOpenApp={onOpenApp}
        onMoreInfo={onMoreInfo}
        onPlayMedia={onPlayMedia}
        onOpenPerson={onOpenPerson}
        onBrowseGenre={onBrowseGenre}
        onAddSearch={onAddSearch}
        onRemoveSearch={onRemoveSearch}
        onClearSearchHistory={onClearSearchHistory}
        onClose={onClose}
        {...props}
      />
    </FocusProvider>,
  );

  return {
    ...utils,
    onOpenApp,
    onMoreInfo,
    onPlayMedia,
    onOpenPerson,
    onBrowseGenre,
    onAddSearch,
    onRemoveSearch,
    onClearSearchHistory,
    onClose,
  };
}

describe("SearchInterface redesign", () => {
  beforeEach(() => {
    mocks.searchTmdbMulti.mockReset().mockResolvedValue(SAMPLE_TITLES);
    mocks.searchTmdbPeople.mockReset().mockResolvedValue([]);
    mocks.searchMusicTracks.mockReset().mockResolvedValue([]);
  });

  it("shows recent searches, quick suggestions, and genre discovery tiles when empty", async () => {
    const { onRemoveSearch, onClearSearchHistory, onBrowseGenre } = renderSearch({
      searchHistory: ["Severance", "Blade Runner"],
    });

    expect(screen.getByText("Recent Searches")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Severance" })).toBeInTheDocument();
    expect(screen.getByText("Browse by Genre")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Remove Severance from recent searches" }));
    expect(onRemoveSearch).toHaveBeenCalledWith("Severance");

    fireEvent.click(screen.getByRole("button", { name: "Clear All" }));
    expect(onClearSearchHistory).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: /Sci-Fi/i }));
    expect(onBrowseGenre).toHaveBeenCalledWith("science-fiction");
  });

  it("spotlights the top ranked match without duplicating it in the grid below", async () => {
    mocks.searchTmdbPeople.mockResolvedValue(SAMPLE_PEOPLE);
    const { onPlayMedia, onMoreInfo, onOpenPerson } = renderSearch({ initialQuery: "Dune" });

    const spotlight = await screen.findByRole("region", { name: "Top result" });
    expect(spotlight).toHaveTextContent("Dune");

    // Dune: Part Two appears in More Results; Dune itself is not duplicated.
    expect(screen.getByText("More Results")).toBeInTheDocument();
    expect(screen.getByText("Dune: Part Two")).toBeInTheDocument();
    expect(screen.getAllByText("Dune")).toHaveLength(1);

    fireEvent.click(screen.getByRole("button", { name: "Play Now" }));
    expect(onPlayMedia).toHaveBeenCalledWith(
      expect.objectContaining({ tmdbId: 438631, title: "Dune", kind: "video" }),
    );

    fireEvent.click(screen.getByRole("button", { name: "More Info" }));
    expect(onMoreInfo).toHaveBeenCalledWith(
      expect.objectContaining({ tmdbId: 438631, title: "Dune" }),
    );

    // People results link to person details.
    fireEvent.click(screen.getByRole("button", { name: /Timothée Chalamet/i }));
    expect(onOpenPerson).toHaveBeenCalledWith(SAMPLE_PEOPLE[0]);
  });

  it("sorts search results by Top Rated when the sort toggle is clicked", async () => {
    renderSearch({ initialQuery: "Dune" });

    await screen.findByRole("region", { name: "Top result" });
    fireEvent.click(screen.getByRole("button", { name: "Top Rated" }));

    const spotlight = screen.getByRole("region", { name: "Top result" });
    expect(spotlight).toHaveTextContent("Dune: Part Two");
  });

  it("clears query on first Escape press instead of closing Search immediately", async () => {
    const { onClose } = renderSearch({ initialQuery: "Dune" });
    const input = screen.getByRole("searchbox");

    fireEvent.keyDown(input, { key: "Escape" });
    expect(input).toHaveValue("");
    expect(onClose).not.toHaveBeenCalled();

    await waitFor(() => {
      expect(screen.getByText("Try Searching")).toBeInTheDocument();
    });
  });

  it("renders a unified empty state with quick recovery chips when nothing matches", async () => {
    mocks.searchTmdbMulti.mockResolvedValue([]);
    mocks.searchTmdbPeople.mockResolvedValue([]);
    mocks.searchMusicTracks.mockResolvedValue([]);

    renderSearch({ initialQuery: "zzzznoresults" });

    expect(
      await screen.findByText(/No matches for “zzzznoresults”/),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Clear Search" })).toBeInTheDocument();
  });
});
