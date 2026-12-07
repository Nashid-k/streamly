import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

import { SettingsApp } from "../../tvos/components/SettingsApp";
import { FocusProvider } from "../../tvos/focus/FocusManager";

/* ── tvOS Settings app ─────────────────────────────────────────────────────
   Settings is now a full tvOS surface: a five-section glass sidebar with the
   detail pane on the right. These tests pin what a viewer can actually reach
   with a remote or pointer — section switching, the checkmark that moves with
   the selected screen saver, the local toggles, and every exit. */

function renderSettings(overrides = {}) {
  const props = {
    screenSaverCategory: "aerials",
    onChangeScreenSaverCategory: vi.fn(),
    hiResLossless: true,
    onToggleHiRes: vi.fn(),
    largerText: false,
    onToggleLargerText: vi.fn(),
    onLaunchScreenSaver: vi.fn(),
    onClose: vi.fn(),
    ...overrides,
  };

  render(
    <FocusProvider initialScope="app-settings">
      <SettingsApp {...props} />
    </FocusProvider>,
  );

  return props;
}

const nav = (name) => screen.getByRole("button", { name });

describe("tvOS Settings sections", () => {
  it("opens on Screen Saver with all five sections in the sidebar", () => {
    renderSettings();

    for (const label of [
      "Screen Saver",
      "Remotes and Devices",
      "Video and Audio",
      "Accessibility",
      "System • tvOS 27.2",
    ]) {
      expect(screen.getByRole("button", { name: label })).toBeInTheDocument();
    }

    expect(screen.getByRole("heading", { name: "Screen Saver" })).toBeInTheDocument();
    expect(screen.getByText(/Shuffle cycles Aerials, Memories, Portraits/)).toBeInTheDocument();
  });

  it("switches the detail pane without losing the sidebar", () => {
    renderSettings();

    fireEvent.click(nav("Video and Audio"));
    expect(screen.getByRole("heading", { name: "Video and Audio" })).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Apple Music Hi-Res Lossless/ }),
    ).toBeInTheDocument();

    fireEvent.click(nav("Remotes and Devices"));
    expect(screen.getByRole("heading", { name: "Remotes and Devices" })).toBeInTheDocument();

    fireEvent.click(nav("System • tvOS 27.2"));
    expect(screen.getByRole("heading", { name: "About Apple TV 4K" })).toBeInTheDocument();
    expect(screen.getByText("tvOS 27.2 (24K610)")).toBeInTheDocument();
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

  it("exposes the audio and accessibility toggles", () => {
    const props = renderSettings();

    fireEvent.click(nav("Video and Audio"));
    fireEvent.click(screen.getByRole("button", { name: /Apple Music Hi-Res Lossless/ }));
    expect(props.onToggleHiRes).toHaveBeenCalledTimes(1);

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
