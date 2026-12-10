import { describe, it, expect, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import ApplePlayerShell from "../components/player/shell/ApplePlayerShell";

/* Render and interaction smoke tests: verifies that the Apple-TV shell mounts
   with real Streamly player props, opens popups/drawers/cloud subservers, wires
   appearance/playback controls, and renders styled overlay states. */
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
  orderedSources: [{ key: "rivo-1", label: "Server 1", tag: "4K" }],
  activeSourceKey: "rivo-1",
  rivoServers: [
    { server: "3", name: "Rivo · Orion", tag: "4K" },
    { server: "5", name: "Rivo · Atlas", tag: "1080p" },
  ],
  rivoServer: "3",
  onPickRivoServer: vi.fn(),
  onRequestAvailability: vi.fn(),
  cueBoundaries: [
    { start: 0, end: 200, type: "chapter", title: "1. Volcanic Ridge" },
    { start: 200, end: 900, type: "chapter", title: "2. Observatory Dome" },
  ],
  subtitleSize: 1,
  subtitleBg: 1,
  subtitleLanguages: [{ language: "English", languageId: "en" }],
  prefs: { subtitleColor: "#fff" },
  panel: null,
  setPanel: vi.fn(),
  onTogglePanel: vi.fn(),
  onToggleSettings: vi.fn(),
  ambientEnabled: false,
  onToggleAmbient: vi.fn(),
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

  it("opens the cloud menu with active provider subservers and sources", () => {
    const onRequestAvailability = vi.fn();
    render(
      <ApplePlayerShell {...BASE_PROPS} onRequestAvailability={onRequestAvailability} />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Servers" }));
    expect(onRequestAvailability).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("menu", { name: "Player servers" })).toBeTruthy();
    expect(screen.getByText("Rivo · Orion")).toBeTruthy();
    expect(screen.getByText("Server 1")).toBeTruthy();
  });

  it("wires Ambient Mode toggle inside Settings → Player Appearance", () => {
    const onToggleAmbient = vi.fn();
    render(
      <ApplePlayerShell
        {...BASE_PROPS}
        panel="appearance"
        onToggleAmbient={onToggleAmbient}
      />,
    );
    const toggle = screen.getByRole("switch", { name: "Ambient Mode" });
    fireEvent.click(toggle);
    expect(onToggleAmbient).toHaveBeenCalledTimes(1);
  });

  it("opens Info and Chapters tabs inside the content drawer", () => {
    render(<ApplePlayerShell {...BASE_PROPS} />);
    fireEvent.click(screen.getByRole("tab", { name: "Info" }));
    expect(screen.getByText("About This Episode")).toBeTruthy();
    expect(screen.getByText("Episode four.")).toBeTruthy();

    fireEvent.click(screen.getByRole("tab", { name: "Chapters" }));
    expect(screen.getAllByText("1. Volcanic Ridge").length).toBeGreaterThan(0);
    expect(screen.getAllByText("2. Observatory Dome").length).toBeGreaterThan(0);
  });

  it("keeps subtitles rendered even while controls auto-hide", () => {
    render(
      <ApplePlayerShell
        {...BASE_PROPS}
        playing={true}
        controlsVisible={false}
        activeSubtitle="Sub-glacial resonance detected."
      />,
    );
    expect(screen.getByText("Sub-glacial resonance detected.")).toBeTruthy();
  });

  it("renders styled Still Watching prompt when active", () => {
    render(<ApplePlayerShell {...BASE_PROPS} stillWatching={true} />);
    const dialog = screen.getByRole("alertdialog", { name: "Still watching?" });
    expect(dialog.className).toContain("ap-still-scrim");
    expect(screen.getByRole("button", { name: "Continue Watching" })).toBeTruthy();
  });
});
