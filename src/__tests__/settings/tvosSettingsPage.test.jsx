import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";

import SettingsPage from "../../pages/SettingsPage";
import { PreferencesProvider } from "../../context/PreferencesContext";
import { ToastProvider } from "../../components/Toast.jsx";

function renderPage(initialEntry = "/settings") {
  render(
    <MemoryRouter initialEntries={[initialEntry]}>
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

describe("Settings route (Studio v3)", () => {
  it("mounts the settings shell with Playback active by default", () => {
    renderPage();

    const container = document.querySelector(".st-page-container");
    expect(container).toBeTruthy();
    expect(container).toHaveAttribute("data-larger-text", "false");
    expect(screen.getByRole("heading", { name: "Settings" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Playback" })).toBeInTheDocument();
  });

  it("applies and reports the larger-text switch in Accessibility", () => {
    renderPage();

    fireEvent.click(screen.getByRole("button", { name: "Accessibility" }));
    expect(screen.getByRole("heading", { name: "Accessibility" })).toBeInTheDocument();
    expect(screen.getByText("Standard desktop text scale.")).toBeInTheDocument();

    const toggle = screen.getByRole("switch", { name: "Larger Text" });
    fireEvent.click(toggle);

    expect(document.querySelector(".st-page-container")).toHaveAttribute("data-larger-text", "true");
    expect(screen.getByText("Enabled across menus and lists.")).toBeInTheDocument();
  });

  it("hydrates the active section from ?tab= and allows switching tabs", () => {
    renderPage("/settings?tab=subtitles");
    expect(screen.getByRole("heading", { name: "Subtitles" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Servers" }));
    expect(screen.getByRole("heading", { name: "Servers" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Appearance" }));
    expect(screen.getByRole("heading", { name: "Appearance" })).toBeInTheDocument();
  });

  it("renders all real Streamly settings tabs with no Screen Saver or Music entries", () => {
    renderPage();

    for (const label of [
      "Playback",
      "Subtitles",
      "Servers",
      "Account",
      "Notifications",
      "Data",
      "Appearance",
      "Accessibility",
    ]) {
      expect(screen.getByRole("button", { name: label })).toBeInTheDocument();
    }

    expect(screen.queryByRole("button", { name: "Screen Saver" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Music" })).not.toBeInTheDocument();
  });
});
