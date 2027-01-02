import { describe, it, expect, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import ApplePlayerShell from "../components/player/shell/ApplePlayerShell";

/* Render and interaction smoke tests: verifies that the Apple-TV shell mounts
   with real Streamly player props, wires all engine controls (subservers,
   AUTO_SOURCE highlight, PiP, HUDs, source variants, unaired episodes,
   ended Up Next, Escape back-step, and subtitleEnabled), and renders styled
   overlays. */
const BASE_PROPS = {
  displayTitle: "The Last Horizon",
  displaySubtitle: "Season 2 · Episode 4",
  episode: 4,
  season: 2,
  episodes: [
    { number: 4, title: "The Last Horizon", overview: "Episode four.", still: null, airDate: "2020-01-01" },
    { number: 5, title: "Solaris Drift", overview: "Episode five.", still: null, airDate: "2020-01-08" },
    { number: 6, title: "Future Signal", overview: "Episode six.", still: null, airDate: "2099-01-01" },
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
  orderedSources: [
    { key: "wolftv-1", label: "Server 1", tag: "Up to 4K · Multi-audio" },
    { key: "rivo-1", label: "Server 2", tag: "Up to 4K · Multi-audio · 4 backends" },
    { key: "koddo-1", label: "Server 3", tag: "HLS · Original audio" },
  ],
  activeSourceKey: "wolftv-1",
  rivoServers: [
    { server: "3", name: "Rivo · Meridian", tag: "Balanced · Adaptive" },
    { server: "4", name: "Rivo · Horizon", tag: "Mirror · Adaptive" },
  ],
  rivoServer: "3",
  onPickRivoServer: vi.fn(),
  onRequestAvailability: vi.fn(),
  cueBoundaries: [
    { start: 0, end: 200, type: "chapter", title: "1. Volcanic Ridge" },
    { start: 200, end: 900, type: "chapter", title: "2. Observatory Dome" },
  ],
  subtitleEnabled: true,
  currentSubtitle: { language: "English" },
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

  it("opens the cloud menu with RIVO backends only and omits the sources list below", () => {
    const onRequestAvailability = vi.fn();
    render(
      <ApplePlayerShell {...BASE_PROPS} onRequestAvailability={onRequestAvailability} />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Servers" }));
    expect(onRequestAvailability).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("menu", { name: "Player servers" })).toBeTruthy();
    expect(screen.getByText("Rivo · Meridian")).toBeTruthy();
    expect(screen.getByText("Server 2 · Backends")).toBeTruthy();
    expect(screen.queryByRole("menuitemradio", { name: /Server 3/i })).toBeNull();
  });

  it("renders Settings → Source with server labels and small stacked capability tags", () => {
    render(
      <ApplePlayerShell
        {...BASE_PROPS}
        orderedSources={[
          { key: "wolftv-1", label: "Server 1", tag: "Up to 4K · Multi-audio" },
          { key: "rivo-1", label: "Server 2", tag: "Up to 4K · Multi-audio · 4 backends" },
          { key: "koddo-1", label: "Server 3", tag: "HLS · Original audio" },
        ]}
        panel="servers"
      />,
    );
    expect(screen.getByText("Server 1")).toBeTruthy();
    expect(screen.getByText("Up to 4K · Multi-audio")).toBeTruthy();
    expect(screen.getByText("Server 2")).toBeTruthy();
    expect(screen.getByText("Up to 4K · Multi-audio · 4 backends")).toBeTruthy();
    expect(screen.getByText("Server 3")).toBeTruthy();
    expect(screen.getByText("HLS · Original audio")).toBeTruthy();
  });

  it("resolves __auto__ activeSourceKey via requestedServer when highlighting Source", () => {
    render(
      <ApplePlayerShell
        {...BASE_PROPS}
        activeSourceKey="__auto__"
        requestedServer="koddo-1"
        panel="servers"
      />,
    );
    const server3Btn = screen.getByRole("button", { name: /Server 3/i });
    expect(server3Btn.getAttribute("aria-pressed")).toBe("true");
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

  it("wires sourceVariants inside Settings → Quality", () => {
    const pickSourceQuality = vi.fn();
    render(
      <ApplePlayerShell
        {...BASE_PROPS}
        panel="video"
        sourceVariants={[{ height: 2160, label: "HEVC" }, { height: 1080, label: "AVC" }]}
        sourceHeight={1080}
        pickSourceQuality={pickSourceQuality}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: /4K/i }));
    expect(pickSourceQuality).toHaveBeenCalledWith(2160);
  });

  const QUALITY_LADDER = [
    { uri: "u400", height: 400, label: "480p" },
    { uri: "u528", height: 528, label: "720p" },
    { uri: "u800", height: 800, label: "1080p" },
  ];

  it("wires quality rung picks to pickQuality with the clicked row's uri and height", () => {
    const pickQuality = vi.fn();
    render(
      <ApplePlayerShell
        {...BASE_PROPS}
        panel="video"
        autoLevel={true}
        manualHeight={null}
        currentHeight={400}
        qualities={QUALITY_LADDER}
        pickQuality={pickQuality}
      />,
    );
    fireEvent.click(screen.getByText("720p"));
    expect(pickQuality).toHaveBeenCalledTimes(1);
    expect(pickQuality.mock.calls[0][0]).toBe("u528");
    expect(pickQuality.mock.calls[0][1]).toBe(528);
  });

  it("marks the clicked rung row selected while a manual pick is optimistic", () => {
    // currentHeight still holds the pre-switch rung; manualHeight holds the
    // picked one. The clicked row must be the selected one, not currentHeight's.
    render(
      <ApplePlayerShell
        {...BASE_PROPS}
        panel="video"
        autoLevel={false}
        manualHeight={528}
        currentHeight={400}
        qualities={QUALITY_LADDER}
      />,
    );
    expect(screen.getByText("720p").closest("button").getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByText("480p").closest("button").getAttribute("aria-pressed")).toBe("false");
  });

  it("wires Picture-in-Picture toggle when supported", () => {
    const togglePip = vi.fn();
    render(
      <ApplePlayerShell
        {...BASE_PROPS}
        pipSupported={true}
        pipActive={false}
        togglePip={togglePip}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Picture-in-picture" }));
    expect(togglePip).toHaveBeenCalledTimes(1);
  });

  it("opens Info and Episodes tabs inside the content drawer for a series", () => {
    render(<ApplePlayerShell {...BASE_PROPS} />);
    fireEvent.click(screen.getByRole("tab", { name: "Info" }));
    expect(screen.getByText("About This Episode")).toBeTruthy();
    expect(screen.getByText("Episode four.")).toBeTruthy();

    // A series lists episodes in this tab, not scene-chapter cues; the credits
    // cuts stay on the scrubber as tick marks.
    fireEvent.click(screen.getByRole("tab", { name: "Episodes" }));
    expect(screen.getAllByText("The Last Horizon").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Solaris Drift").length).toBeGreaterThan(0);
    expect(screen.queryByText("1. Volcanic Ridge")).toBeNull();
  });

  it("respects subtitleEnabled and keeps subtitles rendered when chrome auto-hides", async () => {
    const { rerender } = render(
      <ApplePlayerShell
        {...BASE_PROPS}
        playing={true}
        controlsVisible={false}
        subtitleEnabled={true}
        activeSubtitle="Sub-glacial resonance detected."
      />,
    );
    expect(screen.getByText("Sub-glacial resonance detected.")).toBeTruthy();

    rerender(
      <ApplePlayerShell
        {...BASE_PROPS}
        playing={true}
        controlsVisible={false}
        subtitleEnabled={false}
        activeSubtitle="Sub-glacial resonance detected."
      />,
    );
    await waitFor(() => {
      expect(screen.queryByText("Sub-glacial resonance detected.")).toBeNull();
    });
  });

  it("renders hold2x and ended Up Next card even when remainingSeconds is 0", () => {
    render(
      <ApplePlayerShell
        {...BASE_PROPS}
        hold2x={true}
        ended={true}
        currentTime={2880}
        safeDuration={2880}
        upNext={{ number: 5, title: "Solaris Drift" }}
        upNextMs={10000}
      />,
    );
    expect(screen.getByText("2× Speed")).toBeTruthy();
    expect(screen.getByRole("complementary", { name: /Up next: Solaris Drift/i })).toBeTruthy();
  });

  it("lists the season's episodes in the Episodes tab and disables unaired ones", () => {
    render(<ApplePlayerShell {...BASE_PROPS} />);
    // The separate right-hand Episodes orb is gone; the tab is the only entry.
    expect(screen.queryByRole("button", { name: "Episodes" })).toBeNull();
    fireEvent.click(screen.getByRole("tab", { name: "Episodes" }));
    const futureBtn = screen.getByRole("button", { name: /Future Signal/i });
    expect(futureBtn.hasAttribute("disabled")).toBe(true);
    expect(screen.getByRole("button", { name: /Solaris Drift/i }).hasAttribute("disabled")).toBe(
      false,
    );
  });

  it("steps back from Settings subpage via panelBackRef on Escape", () => {
    const setPanel = vi.fn();
    const panelBackRef = { current: null };
    render(
      <ApplePlayerShell
        {...BASE_PROPS}
        panel="video"
        setPanel={setPanel}
        panelBackRef={panelBackRef}
      />,
    );
    expect(typeof panelBackRef.current).toBe("function");
    act(() => {
      panelBackRef.current();
    });
    expect(setPanel).toHaveBeenCalledWith("settings");
  });

  it("renders styled Still Watching prompt when active", () => {
    render(<ApplePlayerShell {...BASE_PROPS} stillWatching={true} />);
    const dialog = screen.getByRole("alertdialog", { name: "Still watching?" });
    expect(dialog.className).toContain("ap-still-scrim");
    expect(screen.getByRole("button", { name: "Continue Watching" })).toBeTruthy();
  });

  it("shows Info overview for movies and hides Chapters when no chapters exist", () => {
    render(
      <ApplePlayerShell
        {...BASE_PROPS}
        mediaType="movie"
        episodes={[]}
        season={1}
        episode={1}
        cueBoundaries={{ source: "dataset", creditsStartSeconds: 5000 }}
        overview="An astronaut embarks on a final deep-space mission."
      />,
    );
    expect(screen.queryByRole("tab", { name: "Chapters" })).toBeNull();
    fireEvent.click(screen.getByRole("tab", { name: "Info" }));
    expect(screen.getByText("About This Movie")).toBeTruthy();
    expect(screen.getByText("An astronaut embarks on a final deep-space mission.")).toBeTruthy();
  });

  it("applies distinct classes for L and XL subtitle sizes", async () => {
    const { rerender } = render(
      <ApplePlayerShell
        {...BASE_PROPS}
        subtitleEnabled={true}
        subtitleSize={2}
        activeSubtitle="Large caption line."
      />,
    );
    expect(screen.getByText("Large caption line.").className).toContain("np-subtitle-line--lg");

    rerender(
      <ApplePlayerShell
        {...BASE_PROPS}
        subtitleEnabled={true}
        subtitleSize={3}
        activeSubtitle="Extra large caption line."
      />,
    );
    const xlLine = await screen.findByText("Extra large caption line.");
    expect(xlLine.className).toContain("np-subtitle-line--xl");
  });

  it("dismisses You're watching PausePreview immediately when playing resumes", async () => {
    vi.useFakeTimers();
    let rerender;
    try {
      ({ rerender } = render(<ApplePlayerShell {...BASE_PROPS} playing={false} />));
      act(() => {
        vi.advanceTimersByTime(5100);
      });
      expect(screen.getByText(/You're watching/i)).toBeTruthy();
    } finally {
      vi.useRealTimers();
    }

    rerender(<ApplePlayerShell {...BASE_PROPS} playing={true} />);
    await waitFor(
      () => {
        expect(screen.queryByRole("dialog", { name: /Paused preview/i })).toBeNull();
      },
      { timeout: 3000 },
    );
  });

  it("wraps video in ap-video-stage and centers transient HUD in ap-volume-hud-anchor", () => {
    const { container } = render(
      <ApplePlayerShell {...BASE_PROPS} hud={{ kind: "volume" }} hudSeq={1} />,
    );
    const stageWrapper = container.querySelector(".ap-video-stage");
    expect(stageWrapper).toBeTruthy();
    expect(stageWrapper.querySelector("video")).toBeTruthy();

    const hudAnchor = container.querySelector(".ap-volume-hud-anchor");
    expect(hudAnchor).toBeTruthy();
    expect(hudAnchor.querySelector(".ap-volume-hud")).toBeTruthy();
  });
});
