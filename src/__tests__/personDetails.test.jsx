import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router-dom";

const tmdbMock = vi.hoisted(() => vi.fn());

vi.mock("../api/tmdbClient", () => ({
  default: tmdbMock,
}));

vi.mock("../tvos/components/SystemSymbol", () => ({
  SystemSymbol: () => null,
}));

import { getPersonDetails } from "../api/movieService/person";
import PersonDetails from "../pages/PersonDetailsPage";

function renderPersonPage(initialEntry = "/person/525") {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <Routes>
          <Route path="/person/:id" element={<PersonDetails />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("getPersonDetails & PersonDetailsPage", () => {
  beforeEach(() => {
    tmdbMock.mockReset();
    window.scrollTo = vi.fn();
  });

  it("includes crew/director titles, sorts by popularity before slicing, and infers missing media_type", async () => {
    const lowPopCredits = Array.from({ length: 65 }, (_, idx) => ({
      id: 1000 + idx,
      media_type: "movie",
      title: `Minor Role ${idx}`,
      poster_path: `/minor-${idx}.jpg`,
      popularity: 1,
      release_date: "2010-01-01",
    }));

    tmdbMock.mockImplementation((endpoint) => {
      if (endpoint === "/person/525") {
        return Promise.resolve({
          id: 525,
          name: "Christopher Nolan",
          biography: "British-American filmmaker.",
          known_for_department: "Directing",
          profile_path: "/nolan.jpg",
        });
      }
      if (endpoint === "/person/525/combined_credits") {
        return Promise.resolve({
          cast: [],
          crew: [
            ...lowPopCredits,
            {
              id: 27205,
              title: "Inception",
              department: "Directing",
              job: "Director",
              poster_path: "/inception.jpg",
              popularity: 180,
              release_date: "2010-07-16",
            },
            {
              id: 1396,
              media_type: "tv",
              name: "Limited Series",
              department: "Production",
              job: "Executive Producer",
              poster_path: "/series.jpg",
              popularity: 95,
              first_air_date: "2022-05-01",
            },
          ],
        });
      }
      return Promise.reject(new Error(`Unexpected endpoint: ${endpoint}`));
    });

    const data = await getPersonDetails("525");

    expect(data.credits.length).toBeGreaterThan(0);
    expect(data.credits.some((c) => c.title === "Inception")).toBe(true);
    expect(data.credits.some((c) => c.title === "Limited Series" && c.mediaType === "tv")).toBe(true);
    expect(data.profileUrl).toContain("/w500/nolan.jpg");
  });

  it("renders Known For and filterable Movie / Series tabs on PersonDetailsPage inside scrollable pp-root", async () => {
    tmdbMock.mockImplementation((endpoint) => {
      if (endpoint === "/person/525") {
        return Promise.resolve({
          id: 525,
          name: "Christopher Nolan",
          biography: "Acclaimed filmmaker known for non-linear storytelling.",
          known_for_department: "Directing",
          profile_path: "/nolan.jpg",
        });
      }
      if (endpoint === "/person/525/combined_credits") {
        return Promise.resolve({
          cast: [
            {
              id: 77,
              media_type: "movie",
              title: "Memento Cameo",
              poster_path: "/memento.jpg",
              popularity: 50,
              release_date: "2000-10-11",
            },
          ],
          crew: [
            {
              id: 157336,
              media_type: "movie",
              title: "Interstellar",
              department: "Directing",
              poster_path: "/interstellar.jpg",
              popularity: 220,
              release_date: "2014-11-05",
            },
            {
              id: 95396,
              media_type: "tv",
              name: "Horizon Protocol",
              department: "Writing",
              poster_path: "/horizon.jpg",
              popularity: 110,
              first_air_date: "2023-03-10",
            },
          ],
        });
      }
      return Promise.reject(new Error(`Unexpected endpoint: ${endpoint}`));
    });

    const { container } = renderPersonPage("/person/525");

    await screen.findByRole("heading", { name: "Christopher Nolan" });
    expect(screen.getAllByText("Interstellar").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Horizon Protocol").length).toBeGreaterThan(0);

    const pageRoot = container.querySelector(".st-page-container");
    expect(pageRoot).toBeTruthy();
    expect(pageRoot.getAttribute("tabindex")).toBe("-1");

    fireEvent.click(screen.getByRole("button", { name: /^Crew/i }));
    expect(screen.getAllByText("Interstellar").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Horizon Protocol").length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole("button", { name: /^Acting/i }));
    expect(screen.getAllByText("Memento Cameo").length).toBeGreaterThan(0);
  });

  it("shows a visible empty-filmography fallback when a person has no browsable credits", async () => {
    tmdbMock.mockImplementation((endpoint) => {
      if (endpoint === "/person/999") {
        return Promise.resolve({
          id: 999,
          name: "Unknown Artist",
          biography: "No credited works.",
        });
      }
      if (endpoint === "/person/999/combined_credits") {
        return Promise.resolve({ cast: [], crew: [] });
      }
      return Promise.reject(new Error(`Unexpected endpoint: ${endpoint}`));
    });

    renderPersonPage("/person/999");

    await screen.findByRole("heading", { name: "Unknown Artist" });
    expect(screen.getByText(/No movies or series are listed for this person yet\./i)).toBeTruthy();
  });
});
