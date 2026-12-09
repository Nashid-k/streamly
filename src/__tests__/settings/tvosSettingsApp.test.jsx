import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

import { SettingsApp } from "../../tvos/components/SettingsApp";
import { FocusProvider } from "../../tvos/focus/FocusManager";
import { PreferencesProvider } from "../../context/PreferencesContext";
import { ToastProvider } from "../../components/Toast.jsx";
import { AuthProvider } from "../../context/AuthContext.jsx";

/* ── tvOS Settings app ─────────────────────────────────────────────────────
   Settings is now a full tvOS surface: the real Streamly sections (Playback,
   Subtitles, Servers, Account, Notifications, Data, Appearance) plus the
   tvOS-native Screen Saver / Accessibility. Placeholder demo sections are gone.
   These tests pin what a viewer can actually reach with a remote or pointer. */

function renderSettings(overrides = {}) {
  const props = {
    screenSaverCategory: "aerials",
    onChangeScreenSaverCategory: vi.fn(),
    largerText: false,
    onToggleLargerText: vi.fn(),
    onLaunchScreenSaver: vi.fn(),
    onClose: vi.fn(),
    ...overrides,
  };

  render(
    <ToastProvider>
      <AuthProvider>
        <PreferencesProvider>
          <FocusProvider initialScope="app-settings">
            <SettingsApp {...props} />
          </FocusProvider>
        </PreferencesProvider>
      </AuthProvider>
    </ToastProvider>,
  );

  return props;
}

const nav = (name) => screen.getByRole("button", { name });

describe("tvOS Settings sections", () => {
  it("opens on Screen Saver with the real section rail", () => {
    renderSettings();

    expect(screen.getByRole("heading", { name: "Screen Saver" })).toBeInTheDocument();
    expect(screen.getByText(/Shuffle cycles Aerials, Memories, Portraits/)).toBeInTheDocument();
  });

  it("renders the real Streamly settings sections", () => {
    renderSettings();

    for (const label of [
      "Screen Saver",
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
  });

  it("removes the placeholder-only demo sections", () => {
    renderSettings();

    expect(screen.queryByRole("button", { name: /Remotes and Devices/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /System • tvOS 27.2/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Video and Audio/ })).not.toBeInTheDocument();
    expect(screen.queryByText(/tvOS 27\.2 \(24K610\)/)).not.toBeInTheDocument();
  });

  it("switches the detail pane without losing the sidebar", () => {
    renderSettings();

    fireEvent.click(nav("Playback"));
    expect(screen.getByRole("heading", { name: "Playback" })).toBeInTheDocument();

    fireEvent.click(nav("Subtitles"));
    expect(screen.getByRole("heading", { name: "Subtitles" })).toBeInTheDocument();

    fireEvent.click(nav("Servers"));
    expect(screen.getByRole("heading", { name: "Servers" })).toBeInTheDocument();

    fireEvent.click(nav("Accessibility"));
    expect(screen.getByRole("heading", { name: "Accessibility" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Larger Text/ })).toBeInTheDocument();
  });

  it("marks the active screen saver with the selected state and a checkmark", () => {
    renderSettings({ screenSaverCategory: "portraits" });

    const portraits = screen.getByRole("button", { name: /^Portraits/ });
    expect(portraits).toHaveAttribute("data-selected", "true");
    expect(portraits.querySelector("svg")).toBeTruthy();

    expect(screen.getByRole("button", { name: /^Aerials/ })).toHaveAttribute(
      "data-selected",
      "false",
    );
  });

  it("reports the picked screen saver category", () => {
    const props = renderSettings();

    fireEvent.click(screen.getByRole("button", { name: /^Memories & Slideshows/ }));

    expect(props.onChangeScreenSaverCategory).toHaveBeenCalledWith("memories");
  });

  it("toggles photo personalization locally", () => {
    renderSettings();

    const row = screen.getByRole("button", { name: /Photo Personalization via iPhone/ });
    expect(row).toHaveTextContent("34 Selected Photos Synced");

    fireEvent.click(row);
    expect(row).toHaveTextContent("Tap to pair iPhone");
  });

  it("exposes the larger-text toggle", () => {
    const props = renderSettings();

    fireEvent.click(nav("Accessibility"));
    fireEvent.click(screen.getByRole("button", { name: /Larger Text/ }));
    expect(props.onToggleLargerText).toHaveBeenCalledTimes(1);
  });

  it("launches the screen saver preview and closes the app", () => {
    const props = renderSettings();

    fireEvent.click(screen.getByRole("button", { name: /Preview Screen Saver Now/ }));
    expect(props.onLaunchScreenSaver).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(props.onClose).toHaveBeenCalledTimes(1);
  });

  it("registers every control with the focus manager", () => {
    renderSettings();

    const controls = screen.getAllByRole("button");
    expect(controls.length).toBeGreaterThan(10);
    for (const control of controls) {
      expect(control).toHaveAttribute("data-focus-id");
      expect(control).toHaveAttribute("data-focus-state");
    }
  });
});
