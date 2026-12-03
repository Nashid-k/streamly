import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import HeroTitleLogo from "../components/HeroTitleLogo";

/* A logo-only hero used to render just an <img>, leaving the home/browse pages
   with no <h1> at all: the title existed only as image alt text. */

vi.mock("../hooks/useTitleLogo", () => ({
  useTitleLogo: () => ({ logoUrl: "https://example.com/wordmark.png", onLogoError: () => {} }),
}));

vi.mock("../utils/posterCache", () => ({
  hasLoadedMediaUrl: () => true,
  markMediaUrlLoaded: () => {},
}));

describe("HeroTitleLogo — heading semantics", () => {
  it("keeps the wordmark inside the page's h1", () => {
    render(<HeroTitleLogo movie={{ id: "tmdb-movie-1", title: "Blade Runner 2099" }} />);

    const heading = screen.getByRole("heading", { level: 1 });
    expect(heading).toHaveClass("hero-title");
    expect(heading).toHaveAccessibleName("Blade Runner 2099");
    expect(heading.querySelector("img.hero-logo-img")?.getAttribute("alt")).toBe("Blade Runner 2099");
  });
});
