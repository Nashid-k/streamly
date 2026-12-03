import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, waitFor } from "@testing-library/react";
import RotatingRails from "../components/rails/RotatingRails";
import { renderWithProviders } from "../test/testUtils";

/* Regression: un-fetched rotating rows must reserve their height. When they
   rendered nothing, every zero-height sentinel stacked at the feed's tail and
   the 1400px gate opened for all ten rows at once — ten discover requests and
   ~120 cards landing during the hero's first paint. */

const { getDiscoverRail } = vi.hoisted(() => ({ getDiscoverRail: vi.fn() }));

vi.mock("../api/movieService", () => ({
  movieService: { getDiscoverRail },
}));

const RAIL_MOVIES = Array.from({ length: 8 }, (_, i) => ({
  id: `tmdb-movie-${i}`,
  title: `Rail Title ${i}`,
  mediaType: "movie",
  posterUrl: `https://example.com/p${i}.jpg`,
  backdropUrl: `https://example.com/b${i}.jpg`,
  releaseYear: 2020 + i,
  imdbRating: 7,
  genres: ["Drama"],
}));

// `useNearViewport` keeps one observer per rootMargin for the module's lifetime,
// so the list accumulates across tests instead of resetting.
const observers = [];

class FakeIntersectionObserver {
  constructor(callback) {
    this.callback = callback;
    this.targets = new Set();
    observers.push(this);
  }
  observe(target) {
    this.targets.add(target);
  }
  unobserve(target) {
    this.targets.delete(target);
  }
  disconnect() {
    this.targets.clear();
  }
}

function intersectionFor(el) {
  return { target: el, isIntersecting: true, intersectionRatio: 1 };
}

describe("rotating home rails — viewport gate", () => {
  beforeEach(() => {
    getDiscoverRail.mockReset();
    getDiscoverRail.mockResolvedValue(RAIL_MOVIES);
    globalThis.IntersectionObserver = FakeIntersectionObserver;
  });

  it("reserves each off-screen row's height and fetches nothing yet", () => {
    renderWithProviders(<RotatingRails filter="all" />, { route: "/" });

    const gates = document.querySelectorAll(".rail-gate");
    expect(gates).toHaveLength(10);
    // Every row keeps a skeleton in place so the sentinels below it sit at
    // their real offsets instead of collapsing onto one another.
    for (const gate of gates) {
      expect(gate.classList.contains("rail-gate--reserved")).toBe(true);
      expect(gate.firstElementChild?.classList.contains("home-rail--skeleton")).toBe(true);
    }
    expect(document.querySelectorAll(".home-card")).toHaveLength(0);
    expect(getDiscoverRail).not.toHaveBeenCalled();
  });

  it("mounts only the row whose gate opened", async () => {
    renderWithProviders(<RotatingRails filter="all" />, { route: "/" });

    const [firstGate] = document.querySelectorAll(".rail-gate");
    const observer = observers.find((o) => o.targets.has(firstGate));
    expect(observer).toBeTruthy();

    act(() => {
      observer.callback([intersectionFor(firstGate)]);
    });

    // HomeRail paints its 6-card preview until its own observer reports the
    // row in view, so the count here is "cards, not skeleton placeholders".
    await waitFor(() => {
      expect(document.querySelectorAll(".home-card").length).toBeGreaterThan(0);
    });
    expect(getDiscoverRail).toHaveBeenCalledTimes(1);
    // The other nine rows stay parked behind their reserved skeletons.
    expect(document.querySelectorAll(".rail-gate--reserved")).toHaveLength(9);
  });
});
