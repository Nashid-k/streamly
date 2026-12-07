import { describe, expect, it } from "vitest";

import {
  buildFactRows,
  buildPlaybackEpisodes,
  castMonogram,
  describeResume,
  pickPlaybackEpisode,
  withoutCurrentTitle,
} from "../../tvos/details/detailModel";

/* ── tvOS detail model ─────────────────────────────────────────────────────
   The detail page's resume target, player episode payload and facts panel are
   pure functions so the playback contract can be pinned without mounting the
   page. These tests are the regression proof for the old bugs: the details page
   hard-coded S1E1, sent `name` instead of `title` to the player, and dropped
   the air date the player uses to filter unaired episodes. */

const episode = (number, overrides = {}) => ({
  id: 100 + number,
  episodeNumber: number,
  seasonNumber: 1,
  name: `Episode ${number}`,
  overview: "…",
  stillUrl: null,
  runtimeMinutes: 50,
  airDate: "2022-02-18",
  voteAverage: 8,
  ...overrides,
});

const baseDetails = {
  title: "Severance",
  tagline: "",
  genres: ["Drama"],
  releaseYear: "2022",
  releaseDate: "2022-02-18",
  lastAirDate: "2025-03-21",
  status: "Returning Series",
  certification: "TV-MA",
  originalLanguage: "en",
  spokenLanguages: ["English"],
  productionCountries: ["United States"],
  productionCompanies: [],
  collection: null,
  trailerKey: null,
  logoUrl: null,
  imdbId: null,
  voteAverage: 8.4,
  voteCount: 1200,
  overview: "…",
  directorOrCreator: "Dan Erickson",
  keyPeople: [],
  cast: [],
  similar: [],
};

describe("buildPlaybackEpisodes", () => {
  it("converts TMDB episodes into the payload the player's menu reads", () => {
    const [first] = buildPlaybackEpisodes([episode(1)]);

    expect(first).toMatchObject({
      number: 1,
      title: "Episode 1",
      name: "Episode 1",
      airDate: "2022-02-18",
      runtimeMinutes: 50,
      voteAverage: 8,
    });
    // The player reads `title` and `airDate`; the detail card reads `name`.
    expect(first.title).not.toBeUndefined();
    expect(first.still).toBeUndefined();
    expect("stillUrl" in first).toBe(false);
  });

  it("keeps a still URL under the player's `still` key", () => {
    const [first] = buildPlaybackEpisodes([
      episode(1, { stillUrl: "https://image.tmdb.org/t/p/w1280/still.jpg" }),
    ]);

    expect(first.still).toBe("https://image.tmdb.org/t/p/w1280/still.jpg");
  });
});

describe("describeResume", () => {
  it("returns null without a real position", () => {
    expect(describeResume(null, "movie", 1)).toBeNull();
    expect(describeResume({ timestamp: 0 }, "movie", 1)).toBeNull();
  });

  it("computes progress and time left for a movie", () => {
    const resume = describeResume(
      { timestamp: 600, durationMins: 120 },
      "movie",
      1,
    );

    expect(resume).toMatchObject({
      timestamp: 600,
      season: null,
      episode: null,
      sameSeason: true,
      remainingSeconds: 6600,
    });
    expect(resume.progress).toBeCloseTo(8.33, 2);
  });

  it("carries the saved season/episode and flags a different selected season", () => {
    const entry = { timestamp: 1200, savedSeason: 1, savedEpisode: 3, durationMins: 50 };

    expect(describeResume(entry, "tv", 1, 50)).toMatchObject({
      season: 1,
      episode: 3,
      sameSeason: true,
    });
    expect(describeResume(entry, "tv", 2, 50)).toMatchObject({
      season: 1,
      episode: 3,
      sameSeason: false,
    });
  });

  it("refuses a TV resume point without a saved episode", () => {
    expect(
      describeResume({ timestamp: 600, savedSeason: 1 }, "tv", 1, 50),
    ).toBeNull();
  });

  it("falls back to the details runtime when the entry has none", () => {
    const resume = describeResume({ timestamp: 600 }, "movie", 1, 100);

    expect(resume.progress).toBe(10);
    expect(resume.remainingSeconds).toBe(5400);
  });
});

describe("pickPlaybackEpisode", () => {
  const episodes = [episode(1), episode(2), episode(3)];

  it("lands on the resumed episode", () => {
    const resume = describeResume(
      { timestamp: 900, savedSeason: 1, savedEpisode: 2, durationMins: 50 },
      "tv",
      1,
    );

    expect(pickPlaybackEpisode(episodes, resume)?.episodeNumber).toBe(2);
  });

  it("starts at the first episode without a resume target", () => {
    expect(pickPlaybackEpisode(episodes, null)?.episodeNumber).toBe(1);
    expect(pickPlaybackEpisode([], null)).toBeNull();
  });
});

describe("buildFactRows", () => {
  it("lists TV facts from the details payload", () => {
    const labels = buildFactRows(
      {
        ...baseDetails,
        episodesCount: 20,
        episodeRuntimeMinutes: 50,
        seasons: [
          { seasonNumber: 1, name: "Season 1", episodeCount: 10 },
          { seasonNumber: 2, name: "Season 2", episodeCount: 10 },
        ],
      },
      "tv",
    ).map((fact) => fact.label);

    expect(labels).toEqual(
      expect.arrayContaining([
        "Status",
        "First Aired",
        "Last Aired",
        "Seasons",
        "Episodes",
        "Episode Runtime",
        "Certification",
        "Language",
        "Country",
        "TMDB Votes",
      ]),
    );
  });

  it("lists movie runtime and release date instead of TV fields", () => {
    const labels = buildFactRows(
      { ...baseDetails, runtimeMinutes: 128 },
      "movie",
    ).map((fact) => fact.label);

    expect(labels).toContain("Runtime");
    expect(labels).toContain("Release Date");
    expect(labels).not.toContain("Seasons");
    expect(labels).not.toContain("First Aired");
  });

  it("returns no rows without details", () => {
    expect(buildFactRows(null, "movie")).toEqual([]);
  });
});

describe("withoutCurrentTitle", () => {
  const titles = [
    { id: 1, mediaType: "movie", title: "One", overview: "", backdropUrl: null, posterUrl: null, voteAverage: 0, releaseYear: "2020" },
    { id: 1, mediaType: "tv", title: "One Show", overview: "", backdropUrl: null, posterUrl: null, voteAverage: 0, releaseYear: "2020" },
    { id: 2, mediaType: "movie", title: "Two", overview: "", backdropUrl: null, posterUrl: null, voteAverage: 0, releaseYear: "2021" },
  ];

  it("drops only the same id AND media type", () => {
    expect(withoutCurrentTitle(titles, 1, "movie").map((title) => title.title)).toEqual([
      "One Show",
      "Two",
    ]);
  });

  it("leaves the list alone without a TMDB id", () => {
    expect(withoutCurrentTitle(titles, undefined, "movie")).toHaveLength(3);
  });
});

describe("castMonogram", () => {
  it("builds the circular fallback initials", () => {
    expect(castMonogram("Adam Scott")).toBe("AS");
    expect(castMonogram("  ")).toBe("?");
    expect(castMonogram("Cher")).toBe("C");
  });
});
