import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { useEffect } from "react";

import { FocusProvider, useFocusable, useFocusManager } from "../../tvos/focus/FocusManager";

/* ── tvOS focus manager ────────────────────────────────────────────────────
   A remote has no pointer: focus is moved by geometry and committed with
   Enter. The Settings app and every tvOS screen sit on this manager, so the
   directional walk, the press delay and Back are asserted here once. */

const ORIGINAL_SCROLL = Element.prototype.scrollIntoView;

function place(element, left, top, width = 100, height = 50) {
  element.getBoundingClientRect = () => ({
    left,
    top,
    width,
    height,
    right: left + width,
    bottom: top + height,
    x: left,
    y: top,
    toJSON() {},
  });
}

function Row({ id, onActivate }) {
  const { focusProps } = useFocusable({ id, scope: "probe", onActivate });
  return (
    <button {...focusProps} type="button" data-testid={id}>
      {id}
    </button>
  );
}

function BackProbe({ onBack }) {
  const { setSystemCallbacks } = useFocusManager();
  useEffect(() => {
    setSystemCallbacks({ onBack });
  }, [onBack, setSystemCallbacks]);
  return null;
}

function renderRows({ onBack } = {}) {
  render(
    <FocusProvider initialScope="probe">
      {onBack && <BackProbe onBack={onBack} />}
      <Row id="left" onActivate={vi.fn()} />
      <Row id="right" onActivate={vi.fn()} />
      <Row id="below" onActivate={vi.fn()} />
    </FocusProvider>,
  );

  place(screen.getByTestId("left"), 0, 0);
  place(screen.getByTestId("right"), 300, 0);
  place(screen.getByTestId("below"), 0, 220);
}

beforeEach(() => {
  document.body.removeAttribute("data-input-mode");
  Element.prototype.scrollIntoView = vi.fn();
});

afterAll(() => {
  if (ORIGINAL_SCROLL) Element.prototype.scrollIntoView = ORIGINAL_SCROLL;
  else delete Element.prototype.scrollIntoView;
});

describe("tvOS focus navigation", () => {
  it("takes the first arrow as 'focus something', then moves by geometry", () => {
    renderRows();

    fireEvent.keyDown(window, { key: "ArrowRight" });
    expect(screen.getByTestId("left")).toHaveAttribute("data-focus-state", "focused");
    expect(document.body).toHaveAttribute("data-input-mode", "remote");

    fireEvent.keyDown(window, { key: "ArrowRight" });
    expect(screen.getByTestId("right")).toHaveAttribute("data-focus-state", "focused");
    expect(screen.getByTestId("left")).toHaveAttribute("data-focus-state", "default");
  });

  it("moves down to the aligned row, not to the nearest row in any direction", () => {
    renderRows();

    fireEvent.keyDown(window, { key: "ArrowDown" }); // focus first row
    fireEvent.keyDown(window, { key: "ArrowDown" }); // then descend

    expect(screen.getByTestId("below")).toHaveAttribute("data-focus-state", "focused");
  });

  it("presses for 110ms before activating the focused row", () => {
    vi.useFakeTimers();
    const onActivate = vi.fn();
    render(
      <FocusProvider initialScope="probe">
        <Row id="only" onActivate={onActivate} />
      </FocusProvider>,
    );
    place(screen.getByTestId("only"), 0, 0);

    fireEvent.keyDown(window, { key: "ArrowRight" });
    fireEvent.keyDown(window, { key: "Enter" });

    expect(screen.getByTestId("only")).toHaveAttribute("data-focus-state", "pressed");
    expect(onActivate).not.toHaveBeenCalled();

    act(() => vi.advanceTimersByTime(120));

    expect(onActivate).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("only")).toHaveAttribute("data-focus-state", "focused");
    vi.useRealTimers();
  });

  it("lets the host consume Back before popping a scope", () => {
    const onBack = vi.fn(() => true);
    renderRows({ onBack });

    fireEvent.keyDown(window, { key: "Escape" });

    expect(onBack).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("left")).toBeInTheDocument();
  });

  it("moves focus on hover and clears it on leave for a pointer", () => {
    renderRows();

    fireEvent.mouseEnter(screen.getByTestId("left"));
    expect(screen.getByTestId("left")).toHaveAttribute("data-focus-state", "focused");

    fireEvent.mouseLeave(screen.getByTestId("left"));
    expect(screen.getByTestId("left")).toHaveAttribute("data-focus-state", "default");
  });

  it("keeps hover focus once the remote is the active input", () => {
    renderRows();

    fireEvent.keyDown(window, { key: "ArrowRight" });
    fireEvent.mouseEnter(screen.getByTestId("right"));
    fireEvent.mouseLeave(screen.getByTestId("right"));

    expect(screen.getByTestId("right")).toHaveAttribute("data-focus-state", "focused");
  });

  it("switches input mode back to pointer on mouse movement", () => {
    renderRows();

    fireEvent.keyDown(window, { key: "ArrowRight" });
    expect(document.body).toHaveAttribute("data-input-mode", "remote");

    fireEvent.mouseMove(window);
    expect(document.body).toHaveAttribute("data-input-mode", "pointer");
  });
});
