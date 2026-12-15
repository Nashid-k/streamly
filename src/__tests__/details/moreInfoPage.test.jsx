import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";

import { BANNER_TRAILER_DELAY_MS, MoreInfoPage } from "../../tvos/components/MoreInfoPage";
import { FocusProvider } from "../../tvos/focus/FocusManager";

/* ── tvOS More Info page ───────────────────────────────────────────────────
   The six capabilities restored from the old details page (facts, trailer,
   resume context, episode watch state, circular cast, related rails) plus the
   playback payload contract. The player bugs this suite guards against:
   S1E1 was hard-coded, in-player episode picks were ignored, and the episodes
   payload used `name`/`stillUrl` where the player reads `title`/`still`. */

const mocks = vi.hoisted(() => ({
  fetchMediaDetails: vi.fn(),
  fetchTvSeasonEpisodes: vi.fn(),
  fetchCollectionParts: vi.fn(),
  fetchCompanyTitles: vi.fn(),
  fetchPersonTitles: vi.fn(),
}));

vi.mock("../../tvos/services/tmdb", () => ({
  fetchMediaDetails: mocks.fetchMediaDetails,
  fetchTvSeasonEpisodes: mocks.fetchTvSeasonEpisodes,
  fetchCollectionParts: mocks.fetchCollectionParts,
  fetchCompanyTitles: mocks.fetchCompanyTitles,
  fetchPersonTitles: mocks.fetchPersonTitles,
}));

vi.mock("../../hooks/useTitleLogo", () => ({
  default: () => ({ logoUrl: null, onLogoError: vi.fn() }),
}));

vi.mock("../../components/RatingsCluster", () => ({
  default: () => null,
}));

const item = {
  id: "tmdb-tv-95396",
  tmdbId: 95396,
  mediaType: "tv",
  title: "Severance",
  subtitle: "Mark leads a team whose memories are surgically divided.",
  badge: "Streamly",
  category: "Series",
  rating: "4K HDR",
  gradient: "linear-gradient(120deg, #101826 0%, #1d2f45 50%, #111924 100%)",
  accentColor: "#0a84ff",
  backdropUrl: "https://image.tmdb.org/t/p/w1280/backdrop.jpg",
  posterUrl: "https://image.tmdb.org/t/p/w500/poster.jpg",
};

const episodes = [
  {
    id: 11,
    episodeNumber: 1,
    seasonNumber: 1,
    name: "Good News About Hell",
    overview: "Mark receives a promotion.",
    stillUrl: "https://image.tmdb.org/t/p/w1280/e1.jpg",
    runtimeMinutes: 57,
    airDate: "2022-02-18",
    voteAverage: 8.1,
  },
  {
    id: 12,
    episodeNumber: 2,
    seasonNumber: 1,
    name: "Half Loop",
    overview: "The team celebrates a birthday.",
    stillUrl: null,
    runtimeMinutes: 50,
    airDate: "2022-02-25",
    voteAverage: 8.4,
  },
];

const details = {
  title: "Severance",
  backdropUrl: "https://image.tmdb.org/t/p/w1280/backdrop.jpg",
  posterUrl: "https://image.tmdb.org/t/p/w500/poster.jpg",
  tagline: "Who are you?",
  genres: ["Drama", "Mystery"],
  numberOfSeasons: 2,
  episodesCount: 20,
  episodeRuntimeMinutes: 50,
  seasons: [
    { seasonNumber: 1, name: "Season 1", episodeCount: 10 },
    { seasonNumber: 2, name: "Season 2", episodeCount: 10 },
  ],
  releaseYear: "2022",
  releaseDate: "2022-02-18",
  lastAirDate: "2025-03-21",
  status: "Returning Series",
  certification: "TV-MA",
  originalLanguage: "en",
  spokenLanguages: ["English"],
  productionCountries: ["United States"],
  productionCompanies: [{ id: 1, name: "Red Hour", logoUrl: null }],
  collection: { id: 7, name: "Severance Collection", posterUrl: null, backdropUrl: null },
  trailerKey: "abc123",
  logoUrl: null,
  imdbId: "tt11280740",
  voteAverage: 8.4,
  voteCount: 1234,
  overview: "Mark leads a team whose memories are surgically divided.",
  directorOrCreator: "Dan Erickson",
  keyPeople: [{ id: 21, name: "Dan Erickson", role: "Creator" }],
  cast: [
    { id: 31, name: "Adam Scott", character: "Mark Scout", profileUrl: null },
    { id: 32, name: "Britt Lower", character: "Helly R.", profileUrl: null },
  ],
  similar: [],
};

const related = {
  id: 99,
  mediaType: "tv",
  title: "Related Show",
  overview: "Another series.",
  backdropUrl: null,
  posterUrl: "https://image.tmdb.org/t/p/w500/related.jpg",
  voteAverage: 7.2,
  releaseYear: "2023",
};

beforeEach(() => {
  mocks.fetchMediaDetails.mockReset().mockResolvedValue(details);
  mocks.fetchTvSeasonEpisodes.mockReset().mockResolvedValue(episodes);
  mocks.fetchCollectionParts.mockReset().mockResolvedValue([related]);
  mocks.fetchCompanyTitles.mockReset().mockResolvedValue([related]);
  mocks.fetchPersonTitles.mockReset().mockResolvedValue([related]);
});

function renderPage(overrides = {}) {
  const props = {
    item,
    watchedEntry: null,
    onPlay: vi.fn(),
    onSelectItem: vi.fn(),
    onSelectCast: vi.fn(),
    onClose: vi.fn(),
    ...overrides,
  };

  render(
    <FocusProvider initialScope="more-info">
      <MoreInfoPage {...props} />
    </FocusProvider>,
  );

  return props;
}

const titleHeading = () => screen.findByRole("heading", { name: "Severance", level: 1 });

describe("MoreInfoPage restored sections", () => {
  it("renders facts, trailer, circular cast and the related rails", async () => {
    renderPage();
    await titleHeading();

    // Facts panel — TV-specific rows, not the movie runtime row.
    expect(await screen.findByText("First Aired")).toBeInTheDocument();
    // The certification appears in both the topbar chip and the facts panel.
    expect(screen.getAllByText("TV-MA").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("Returning Series").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("TMDB Votes")).toBeInTheDocument();

    // Metadata is rendered as distinct visual chips and semantic fact cards.
    expect(document.querySelector(".mi-meta-chip--status")).toHaveTextContent("Returning Series");
    expect(document.querySelector(".mi-meta-chip--airdate")).toHaveTextContent("Last aired");
    expect(document.querySelector(".mi-meta-chip--episodes")).toHaveTextContent("20 Episodes");
    expect(document.querySelector(".mi-fact--status")).toHaveTextContent("Returning Series");
    expect(document.querySelector(".mi-fact--first-aired")).toHaveTextContent("2022");

    // Trailer opens the YouTube overlay and closes again.
    fireEvent.click(screen.getByRole("button", { name: /Trailer/ }));
    const frame = document.querySelector('iframe[title="Severance trailer"]');
    expect(frame).toBeTruthy();
    expect(frame.getAttribute("src")).toContain("abc123");
    fireEvent.click(screen.getByRole("button", { name: "Close Trailer" }));
    expect(document.querySelector('iframe[title="Severance trailer"]')).toBeNull();

    // Circular cast rail.
    const castCard = screen.getByRole("button", { name: /Adam Scott/ });
    expect(castCard).toHaveClass("mi-cast-card");
    expect(castCard.querySelector(".mi-cast-face")).toBeTruthy();
    expect(screen.getByRole("button", { name: /Britt Lower/ })).toBeInTheDocument();

    // Add to Up Next feature has been removed from title details.
    expect(screen.queryByRole("button", { name: /Up Next/i })).toBeNull();

    // Collection, studio and creator rails.
    expect(
      await screen.findByRole("heading", { name: "Part of Severance Collection" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "More from Red Hour" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "More from Dan Erickson" })).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /Related Show/ })).toHaveLength(3);
  });

  it("sends the selected season and a player-shaped episode list on Play", async () => {
    const { onPlay } = renderPage();
    await titleHeading();
    await screen.findByText("Good News About Hell");
    expect(screen.getAllByText("Aired").length).toBeGreaterThan(0);
    expect(document.querySelector(".mi-ep-air-state--aired")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /^Play$/ }));

    expect(onPlay).toHaveBeenCalledTimes(1);
    const payload = onPlay.mock.calls[0][0];
    expect(payload).toMatchObject({
      tmdbId: 95396,
      mediaType: "tv",
      title: "Severance",
      seasonNumber: 1,
      episodeNumber: 1,
      runtimeMinutes: 57,
    });
    expect(payload.episodes).toHaveLength(2);
    expect(payload.episodes[0]).toMatchObject({
      number: 1,
      title: "Good News About Hell",
      still: "https://image.tmdb.org/t/p/w1280/e1.jpg",
      airDate: "2022-02-18",
    });
  });

  it("resumes the saved episode instead of hard-coding S1E1", async () => {
    const { onPlay } = renderPage({
      watchedEntry: {
        timestamp: 1200,
        savedSeason: 1,
        savedEpisode: 2,
        durationMins: 50,
      },
    });
    await titleHeading();
    await screen.findByText("Good News About Hell");

    const resumeButtons = screen.getAllByRole("button", { name: /Resume/ });
    expect(resumeButtons.length).toBeGreaterThan(0);
    fireEvent.click(resumeButtons[0]);

    const payload = onPlay.mock.calls[0][0];
    expect(payload.seasonNumber).toBe(1);
    expect(payload.episodeNumber).toBe(2);
    expect(payload.runtimeMinutes).toBe(50);
  });

  it("locks Play and unaired episodes until the release date", async () => {
    mocks.fetchMediaDetails.mockResolvedValue({
      ...details,
      releaseDate: "2999-01-01",
      status: "In Production",
    });
    mocks.fetchTvSeasonEpisodes.mockResolvedValue(
      episodes.map((episode) => ({ ...episode, airDate: "2999-01-01" })),
    );

    renderPage();
    await titleHeading();

    const play = await screen.findByRole("button", { name: /Not yet released/ });
    expect(play).toBeDisabled();

    const episodeCard = await screen.findByRole("button", {
      name: /Good News About Hell/,
    });
    expect(episodeCard).toBeDisabled();
  });

  it("shows a retryable error instead of a silent blank hero", async () => {
    mocks.fetchMediaDetails
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce(details);

    renderPage();

    expect(
      await screen.findByRole("heading", { name: "Couldn’t load this title" }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Try Again/ }));

    await waitFor(() => expect(mocks.fetchMediaDetails).toHaveBeenCalledTimes(2));
    expect(await titleHeading()).toBeInTheDocument();
  });

  it("renders seasons in a dropdown and loads episodes for the picked season", async () => {
    renderPage();
    await titleHeading();
    await screen.findByText("Good News About Hell");

    const trigger = screen.getByRole("button", { name: /Season selector/i });
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("listbox", { name: "Seasons" })).toBeNull();

    fireEvent.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    const listbox = screen.getByRole("listbox", { name: "Seasons" });
    expect(listbox).toBeInTheDocument();

    const season2Option = screen.getByRole("option", { name: /Season 2/i });
    fireEvent.click(season2Option);

    await waitFor(() => expect(mocks.fetchTvSeasonEpisodes).toHaveBeenCalledWith(95396, 2));
    expect(screen.queryByRole("listbox", { name: "Seasons" })).toBeNull();
  });

  it("plays the banner trailer muted after a short delay and pauses when player opens", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      const { rerender } = render(
        <FocusProvider initialScope="more-info">
          <MoreInfoPage
            item={item}
            watchedEntry={null}
            paused={false}
            onPlay={vi.fn()}
            onSelectItem={vi.fn()}
            onSelectCast={vi.fn()}
            onClose={vi.fn()}
          />
        </FocusProvider>,
      );

      await titleHeading();
      await screen.findByText("First Aired");

      // Not active before the delay expires.
      expect(document.querySelector('iframe[title="Severance preview"]')).toBeNull();

      await act(async () => {
        vi.advanceTimersByTime(BANNER_TRAILER_DELAY_MS - 100);
      });
      expect(document.querySelector('iframe[title="Severance preview"]')).toBeNull();

      await act(async () => {
        vi.advanceTimersByTime(150);
      });

      const bannerFrame = document.querySelector('iframe[title="Severance preview"]');
      expect(bannerFrame).toBeTruthy();
      expect(bannerFrame.getAttribute("src")).toContain("autoplay=1");
      expect(bannerFrame.getAttribute("src")).toContain("mute=1");
      expect(screen.getByRole("button", { name: "Unmute preview" })).toBeInTheDocument();

      // Opening the full player pauses the background banner trailer.
      rerender(
        <FocusProvider initialScope="more-info">
          <MoreInfoPage
            item={item}
            watchedEntry={null}
            paused={true}
            onPlay={vi.fn()}
            onSelectItem={vi.fn()}
            onSelectCast={vi.fn()}
            onClose={vi.fn()}
          />
        </FocusProvider>,
      );

      expect(document.querySelector('iframe[title="Severance preview"]')).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });
});
