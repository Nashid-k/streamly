import { describe, it, expect, vi, beforeEach } from "vitest";
import { screen, fireEvent, waitFor } from "@testing-library/react";
import { Routes, Route } from "react-router-dom";
import ProviderPage from "../pages/ProviderPage";
import { CURATED_PROVIDER_TITLES } from "../data/providerCatalog";
import { movieService } from "../api/movieService";
import { renderWithProviders } from "../test/testUtils";

vi.mock("../api/movieService", () => ({
  movieService: {
    getDiscover: vi.fn(),
  },
}));

function makeTitles(count) {
  return Array.from({ length: count }, (_, index) => ({
    id: `movie-${index}`,
    title: `Test Title ${index}`,
    posterUrl: `/poster-${index}.jpg`,
    backdropUrl: `/backdrop-${index}.jpg`,
    releaseYear: 2024,
    imdbRating: 7.5,
  }));
}

function renderProviderPage(route = "/provider/8") {
  return renderWithProviders(
    <Routes>
      <Route path="/provider/:providerId" element={<ProviderPage />} />
      <Route path="/provider" element={<ProviderPage />} />
      <Route path="/" element={<div>Home Page</div>} />
    </Routes>,
    { route },
  );
}

describe("ProviderPage", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    movieService.getDiscover.mockResolvedValue([]);
  });

  it("renders the provider hero with logo and title for Netflix (id 8)", async () => {
    renderProviderPage("/provider/8");

    expect(screen.getByRole("heading", { name: "Netflix" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /Movies/i })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /Series/i })).toBeInTheDocument();
  });

  it("switches tabs between Movies and Series", async () => {
    renderProviderPage("/provider/8");

    const moviesTab = screen.getByRole("tab", { name: /Movies/i });
    const seriesTab = screen.getByRole("tab", { name: /Series/i });

    expect(moviesTab).toHaveClass("is-active");
    expect(seriesTab).not.toHaveClass("is-active");

    fireEvent.click(seriesTab);

    expect(seriesTab).toHaveClass("is-active");
    expect(moviesTab).not.toHaveClass("is-active");
  });

  it("shows provider not found for an unknown provider id", async () => {
    renderProviderPage("/provider/unknown-id-99999");

    expect(screen.getByText("Provider not found")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Back to Home/i })).toBeInTheDocument();
  });

  it("resolves slug aliases and renders canonical rails without an in-page back button", async () => {
    const { container } = renderProviderPage("/provider/peacock");

    expect(screen.getByRole("heading", { name: "Peacock Premium" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Back$/i })).not.toBeInTheDocument();
    expect(container.querySelector(".provider-back-btn")).toBeNull();
    expect(container.querySelector(".home-rails-section.provider-rails-section")).not.toBeNull();
    expect(container.querySelector(".home-rails-lead .cw.w .po.wd")).not.toBeNull();

    const moviesTab = screen.getByRole("tab", { name: /^Movies/i });
    expect(moviesTab).toHaveTextContent("8");
  });

  it("resolves prime-video slug to Amazon Prime Video with curated catalog", async () => {
    renderProviderPage("/provider/prime-video");

    expect(screen.getByRole("heading", { name: "Amazon Prime Video" })).toBeInTheDocument();
  });

  it("renders separate live Popular, Top Rated and Latest Releases provider rails", async () => {
    movieService.getDiscover.mockImplementation(({ mediaType }) =>
      Promise.resolve(mediaType === "movie" ? makeTitles(15) : []),
    );

    const { container } = renderProviderPage("/provider/8");

    await waitFor(() => {
      expect(screen.getByRole("tab", { name: /^Movies/i })).toHaveTextContent("15");
    });

    const lead = container.querySelector(".home-rails-lead");
    expect(lead).not.toBeNull();
    expect(lead.querySelectorAll(".cw.w .po.wd").length).toBeGreaterThan(0);
    expect(lead.querySelector("[data-detail-token^='Popular on Netflix:']")).not.toBeNull();

    const rails = container.querySelectorAll(".provider-rails-section > .home-rail");
    expect(rails).toHaveLength(3);
    expect(rails[0]).toHaveClass("home-rails-lead");
    expect(rails[1]).toHaveTextContent("Top Rated on Netflix");
    expect(rails[2]).toHaveTextContent("Latest Releases on Netflix");
    expect(movieService.getDiscover).toHaveBeenCalledWith(expect.objectContaining({ mediaType: "movie", providerId: 8, sortBy: "top_rated" }));
    expect(movieService.getDiscover).toHaveBeenCalledWith(expect.objectContaining({ mediaType: "movie", providerId: 8, sortBy: "newest" }));
    expect(container.querySelector(".provider-grid, .skeleton-grid")).toBeNull();
  });

  it("renders a wide 16:9 lead skeleton rail on Row 0 while catalog loads", () => {
    movieService.getDiscover.mockImplementation(() => new Promise(() => {}));
    const savedMovies = CURATED_PROVIDER_TITLES[8].movies;
    CURATED_PROVIDER_TITLES[8].movies = [];
    try {
      const { container } = renderProviderPage("/provider/8");

      const skeletons = container.querySelectorAll(".home-rail--skeleton");
      expect(skeletons).toHaveLength(3);
      expect(skeletons[0]).toHaveAttribute("data-wide", "true");
      expect(skeletons[1]).not.toHaveAttribute("data-wide");
    } finally {
      CURATED_PROVIDER_TITLES[8].movies = savedMovies;
    }
  });
});
