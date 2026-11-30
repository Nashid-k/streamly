import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, act } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import ContinueWatchingRail from "../components/ContinueWatchingRail";

const mockRemove = vi.fn();
const mockToggle = vi.fn(() => true);
vi.mock("../context/auth", () => ({
  useAppAuth: () => ({
    removeFromContinueWatching: mockRemove,
    isInList: () => false,
    toggleMyList: mockToggle,
    myList: [],
  }),
}));

describe("ContinueWatchingRail", () => {
  beforeEach(() => {
    mockRemove.mockClear();
  });

  const items = [
    {
      id: "movie-1108427",
      title: "Moana",
      backdropUrl: "https://image.tmdb.org/t/p/w780/bmzkFxTZGHW4BlKL6kLm7TDyW4f.jpg",
      timestamp: 120,
      duration: 6900,
    },
    {
      id: "tv-12345",
      title: "Breaking Bad",
      backdropUrl: "https://image.tmdb.org/t/p/w780/test.jpg",
      savedSeason: 2,
      savedEpisode: 4,
      isSeries: true,
      timestamp: 600,
      duration: 3000,
    },
  ];

  it("renders Continue Watching header, items, and formatted remaining time", () => {
    const { container } = render(
      <MemoryRouter>
        <ContinueWatchingRail items={items} />
      </MemoryRouter>
    );

    expect(screen.getByText("Continue Watching")).toBeInTheDocument();
    // The lead row reuses the canonical wide "Trending this week" card shape.
    expect(container.querySelectorAll(".cw.w")).toHaveLength(2);
    expect(container.querySelectorAll(".po.wd")).toHaveLength(2);
    expect(container.querySelectorAll(".po-meta")[1]).toHaveTextContent("S2:E4");
    // Title / progress strings intentionally repeat in the desktop hover
    // preview panel, so assert presence via getAllByText.
    expect(screen.getAllByText("Moana")[0]).toBeInTheDocument();
    expect(screen.getAllByText("Breaking Bad")[0]).toBeInTheDocument();
    // Canonical 2.0 cards put the episode and remaining-time strings in one
    // `small.meta` row, so they are queried as fragments of that combined label.
    expect(screen.getAllByText(/S2:E4/)[0]).toBeInTheDocument();
    expect(screen.getAllByText(/1hr 53m left/)[0]).toBeInTheDocument();
    expect(screen.getAllByText(/40m left/)[0]).toBeInTheDocument();
  });

  it("vibrates every card, pins the remove marks, and commits after the exit", () => {
    vi.useFakeTimers();
    try {
      const { container } = render(
        <MemoryRouter>
          <ContinueWatchingRail items={items} />
        </MemoryRouter>
      );

      fireEvent.click(screen.getByRole("button", { name: /edit list/i }));

      expect(screen.getByText("Done")).toBeInTheDocument();
      expect(container.querySelectorAll(".cw.editing")).toHaveLength(2);

      const removeButtons = screen.getAllByRole("button", {
        name: /^remove .* from continue watching$/i,
      });
      expect(removeButtons).toHaveLength(2);
      for (const button of removeButtons) {
        expect(button).toHaveClass("qa", "home-remove");
      }

      fireEvent.click(removeButtons[0]);
      expect(removeButtons[0].closest(".cw")).toHaveClass("removing");
      expect(mockRemove).not.toHaveBeenCalled();

      act(() => {
        vi.advanceTimersByTime(300);
      });
      expect(mockRemove).toHaveBeenCalledWith("movie-1108427");
    } finally {
      vi.useRealTimers();
    }
  });

  it("commits the removal immediately when the viewer asked for less motion", () => {
    document.documentElement.dataset.reduceMotion = "true";
    try {
      render(
        <MemoryRouter>
          <ContinueWatchingRail items={items} />
        </MemoryRouter>
      );

      fireEvent.click(screen.getByRole("button", { name: /edit list/i }));
      fireEvent.click(screen.getByRole("button", { name: /remove moana/i }));

      expect(mockRemove).toHaveBeenCalledWith("movie-1108427");
    } finally {
      delete document.documentElement.dataset.reduceMotion;
    }
  });

  it("keeps the edit affordance and exit in the canonical stylesheet", () => {
    const homeCss = readFileSync(
      join(process.cwd(), "src", "styles", "home.css"),
      "utf8"
    );

    expect(homeCss).toMatch(
      /\.home-rails-section \.cw\.editing \.cd\s*\{[^}]*animation:\s*homeCardJiggle var\(--dur-tap\)/
    );
    expect(homeCss).toMatch(
      /\.home-rails-section \.cw\.editing \.qa\.home-remove\s*\{[^}]*opacity:\s*1/
    );
    expect(homeCss).toMatch(
      /\.home-rails-section \.cw\.removing \.cd\s*\{[^}]*animation:\s*homeCardRemove var\(--dur-tap\)/
    );
    for (const name of ["homeCardJiggle", "homeRemoveIn", "homeCardRemove", "homeRemoveOut"]) {
      expect(homeCss).toContain(`@keyframes ${name}`);
    }

    const reduced = homeCss.slice(homeCss.indexOf("@media (prefers-reduced-motion: reduce)"));
    expect(reduced).toMatch(/\.home-rails-section \.cw\.editing \.cd/);
    expect(reduced).toMatch(/\.home-rails-section \.cw\.removing \.cd/);
  });

  it("returns null if items array is empty", () => {
    const { container } = render(
      <MemoryRouter>
        <ContinueWatchingRail items={[]} />
      </MemoryRouter>
    );
    expect(container.firstChild).toBeNull();
  });

  it("keeps rail geometry in CSS instead of inline styles", () => {
    const { container } = render(
      <MemoryRouter>
        <ContinueWatchingRail items={items} />
      </MemoryRouter>
    );

    expect(container.querySelector(".sh.home-rail")).not.toBeNull();

    // Card width/gap/padding live in home.css; the hook only writes the two
    // edge-fade custom properties for the mask, never layout geometry.
    const track = container.querySelector(".rail");
    expect(track).not.toBeNull();
    expect(track).toHaveAttribute("data-detail-rail", "Continue Watching");
    expect(track.style.width).toBe("");
    expect(track.style.gap).toBe("");
    expect(track.style.padding).toBe("");

    // The head control is a sized control class, not an ad-hoc utility box.
    expect(screen.getByRole("button", { name: /edit list/i })).toHaveClass("cw-edit-btn");

    // The canonical feed ends at the last card: no "Explore all" terminator.
    expect(screen.queryByText("Show all")).toBeNull();
  });

  it("does not tuck the lead row under the hero", () => {
    const rails = readFileSync(
      join(process.cwd(), "src", "styles", "rails.css"),
      "utf8"
    );

    // The old blanket `-40px` pull-up cancelled the feed gap for whichever row
    // came first — Continue Watching — leaving its heading flush against the
    // hero. The tuck is fluid now and the lead row opts out.
    expect(rails).not.toContain("margin-top: -40px");
    expect(rails).toContain(".home-rails-section > .home-rails-lead");
    expect(rails).toContain("--rail-stack-gap");
  });
});
