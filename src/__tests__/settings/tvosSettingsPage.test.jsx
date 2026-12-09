import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";

import SettingsPage from "../../pages/SettingsPage";
import { PreferencesProvider } from "../../context/PreferencesContext";
import { ToastProvider } from "../../components/Toast.jsx";

/* ── Settings route ────────────────────────────────────────────────────────
   The route composes the tvOS Settings app with the ambient screen saver and
   owns the two ways out: the system Back remote and the on-screen Back pill.
   The preview must also be able to exit itself and change its own category —
   both were dead props after the tvOS migration. */

function renderPage() {
  render(
    <MemoryRouter initialEntries={["/settings"]}>
      <PreferencesProvider>
        <ToastProvider>
          <Routes>
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="/" element={<div>Home route</div>} />
          </Routes>
        </ToastProvider>
      </PreferencesProvider>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  // The ambient preview asks Wikimedia and Open-Meteo for art/weather. Both
  // paths fall back; failing fast keeps this suite offline and deterministic.
  vi.stubGlobal("fetch", vi.fn(() => Promise.reject(new Error("offline"))));
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Settings route", () => {
  it("mounts the tvOS stage with the default larger-text state", () => {
    renderPage();

    const stage = document.querySelector(".tvos-stage");
    expect(stage).toBeTruthy();
    expect(stage).toHaveAttribute("data-larger-text", "false");
    expect(screen.getByText("Settings")).toBeInTheDocument();
  });

  it("applies and reports the larger-text switch", () => {
    renderPage();

    fireEvent.click(screen.getByRole("button", { name: "Accessibility" }));
    const toggle = screen.getByRole("button", { name: /Larger Text/ });
    expect(toggle).toHaveTextContent("Standard viewing distance scale");

    fireEvent.click(toggle);

    expect(document.querySelector(".tvos-stage")).toHaveAttribute("data-larger-text", "true");
    expect(toggle).toHaveTextContent("Enabled across system menus");
  });

  it("opens the ambient preview as a dialog", () => {
    renderPage();

    expect(
      screen.queryByRole("dialog", { name: "Apple TV Ambient Screen Saver" }),
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Preview Screen Saver Now/ }));

    expect(
      screen.getByRole("dialog", { name: "Apple TV Ambient Screen Saver" }),
    ).toBeInTheDocument();
  });

  it("lets the preview change category and exit itself", () => {
    renderPage();

    fireEvent.click(screen.getByRole("button", { name: /Preview Screen Saver Now/ }));
    const dialog = screen.getByRole("dialog", { name: "Apple TV Ambient Screen Saver" });

    fireEvent.click(screen.getByRole("button", { name: "Snoopy" }));
    expect(dialog).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Exit Ambient Mode" }));
    expect(
      screen.queryByRole("dialog", { name: "Apple TV Ambient Screen Saver" }),
    ).not.toBeInTheDocument();

    // The category picked inside the preview is the one Settings now shows.
    expect(screen.getByRole("button", { name: /^Snoopy/ })).toHaveAttribute(
      "data-selected",
      "true",
    );
  });

  it("closes the preview on Back before leaving Settings", () => {
    renderPage();

    fireEvent.click(screen.getByRole("button", { name: /Preview Screen Saver Now/ }));
    fireEvent.keyDown(window, { key: "Escape" });

    expect(
      screen.queryByRole("dialog", { name: "Apple TV Ambient Screen Saver" }),
    ).not.toBeInTheDocument();
    expect(screen.getByText("Settings")).toBeInTheDocument();
  });

  it("navigates home on Back from the app", () => {
    renderPage();

    fireEvent.keyDown(window, { key: "Escape" });

    expect(screen.getByText("Home route")).toBeInTheDocument();
  });

  it("navigates home from the on-screen Back pill", () => {
    renderPage();

    fireEvent.click(screen.getByRole("button", { name: "Back" }));

    expect(screen.getByText("Home route")).toBeInTheDocument();
  });
});
