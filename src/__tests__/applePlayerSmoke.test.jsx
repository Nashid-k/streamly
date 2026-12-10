import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import ApplePlayerShell from "../components/player/shell/ApplePlayerShell";

/* Render-only smoke test: the shell is a large props contract, and this pins
   that it mounts with the real player's data shapes (buildPlaybackEpisodes
   episodes, cue-boundary chapters) instead of the design's mock data. */
const BASE_PROPS = {
  displayTitle: "The Last Horizon",
  displaySubtitle: "Season 2 · Episode 4",
  episode: 4,
  season: 2,
  episodes: [
    { number: 4, title: "The Last Horizon", overview: "Episode four.", still: null },
    { number: 5, title: "Solaris Drift", overview: "Episode five.", still: null },
  ],
  seasonsAvailable: [1, 2],
  chooseEpisode: vi.fn(),
  onSelectSeason: vi.fn(),
  currentTime: 120,
  safeDuration: 2880,
  bufferedRanges: [[0, 800]],
  playing: false,
  volume: 0.8,
  currentHeight: 1080,
  autoLevel: true,
  qualities: [{ uri: "a", height: 1080, label: "1080p" }],
  orderedSources: [{ key: "rivo-1", label: "Server 1" }],
  activeSourceKey: "rivo-1",
  cueBoundaries: [
    { start: 0, end: 200, type: "chapter", title: "1. Volcanic Ridge" },
    { start: 200, end: 900, type: "chapter", title: "2. Observatory Dome" },
  ],
  subtitleSize: 1,
  subtitleBg: 1,
  subtitleLanguages: [],
  prefs: { subtitleColor: "#fff" },
  panel: null,
  setPanel: vi.fn(),
  onTogglePanel: vi.fn(),
  onToggleSettings: vi.fn(),
  playerMode: "streamly",
  everPlayed: true,
  showStage: false,
  backdropUrl: "",
  posterUrl: "",
  videoRef: { current: null },
  screenRef: { current: null },
  scrubRef: { current: null },
  embedRef: { current: null },
  poke: vi.fn(),
  controlsVisible: true,
};

describe("ApplePlayerShell", () => {
  it("mounts with real episode/chapter data and no mock imports", () => {
    render(<ApplePlayerShell {...BASE_PROPS} />);
    expect(screen.getAllByText("The Last Horizon").length).toBeGreaterThan(0);
    expect(screen.getByRole("slider", { name: /seek timeline/i })).toBeTruthy();
  });
});
