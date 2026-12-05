import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import NativePlayerView from "../components/NativePlayerView";

beforeAll(() => {
  if (!window.ResizeObserver) {
    window.ResizeObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    };
  }
});

beforeEach(() => {
  localStorage.clear();
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
    drawImage: vi.fn(),
    clearRect: vi.fn(),
  });
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("player ambient mode control", () => {
  it("exposes an accessible, persistent toggle in Appearance settings", () => {
    const { container } = render(
      <NativePlayerView type="movie" id="550" title="Fight Club" onClose={() => {}} />,
    );

    fireEvent.click(screen.getByRole("button", { name: /^settings$/i }));
    fireEvent.click(screen.getByRole("button", { name: /appearance settings/i }));

    const toggle = screen.getByRole("button", { name: /video-reactive glow/i });
    expect(toggle).toHaveAttribute("aria-pressed", "false");
    expect(container.querySelector(".np-ambient-canvas")).toBeNull();

    fireEvent.click(toggle);

    expect(screen.getByRole("button", { name: /video-reactive glow/i })).toHaveAttribute("aria-pressed", "true");
    expect(localStorage.getItem("streamly_player_ambient_mode")).toBe("1");
    expect(container.querySelector(".np-ambient-canvas")).toBeInTheDocument();
  });
});
