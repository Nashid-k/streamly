import { act, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { PreferencesProvider } from "../../context/PreferencesContext";
import { usePreferences, usePreferenceValue } from "../../context/preferences";
import { LANGUAGE_SENSITIVE_QUERY_PREFIXES } from "../../context/preferencesConstants";
import { PLAYER_SOURCE_LABELS } from "../../constants/sources";
import { queryClient } from "../../queryClient";

/* ── Preferences store ─────────────────────────────────────────────────────
   Preferences are the `setting-*` contract every surface reads. The store has
   to survive hand-edited storage, old server labels, old autoplay keys and a
   second tab — and it must never write a value it would refuse to read. */

function Probe() {
  const { autoplay, notifications, theme, serverOrder, seekTime, subtitleColor, setPreference } =
    usePreferences();
  return (
    <>
      <output data-testid="state">{`${autoplay}:${notifications}:${theme}:${seekTime}`}</output>
      <output data-testid="order">{serverOrder.join(" | ")}</output>
      <output data-testid="subtitle-color">{subtitleColor}</output>
      <button type="button" onClick={() => setPreference("notifications", false)}>
        Disable notifications
      </button>
      <button type="button" onClick={() => setPreference("reduceMotion", true)}>
        Reduce motion
      </button>
      <button type="button" onClick={() => setPreference("theme", "emerald")}>
        Emerald theme
      </button>
      <button type="button" onClick={() => setPreference("seekTime", 0)}>
        Zero seek
      </button>
      <button type="button" onClick={() => setPreference("seekTime", 500)}>
        Huge seek
      </button>
    </>
  );
}

const renderStore = () =>
  render(
    <PreferencesProvider>
      <Probe />
    </PreferencesProvider>,
  );

beforeEach(() => {
  localStorage.clear();
  document.documentElement.removeAttribute("data-theme");
  document.documentElement.removeAttribute("data-reduce-motion");
  document.documentElement.removeAttribute("data-larger-text");
  document.documentElement.style.removeProperty("--theme-global-accentA");
  document.documentElement.style.removeProperty("--theme-global-accentB");
  document.documentElement.style.removeProperty("--accent-primary-rgb");
  document.documentElement.style.removeProperty("--accent-secondary-rgb");
});

describe("preferences defaults and persistence", () => {
  it("uses the product defaults", () => {
    renderStore();

    expect(screen.getByTestId("state")).toHaveTextContent("true:true:default:10");
    expect(screen.getByTestId("order")).toHaveTextContent(PLAYER_SOURCE_LABELS.join(" | "));
  });

  it("migrates the pre-settings autoplay key", () => {
    localStorage.setItem("streamly_autoNext", "false");
    renderStore();
    expect(screen.getByTestId("state")).toHaveTextContent(/^false:/);
  });

  it("updates the active UI and persists the value", () => {
    renderStore();

    act(() => screen.getByText("Disable notifications").click());

    expect(screen.getByTestId("state")).toHaveTextContent("true:false:default:10");
    expect(localStorage.getItem("setting-notifications")).toBe("false");
  });

  it("ignores keys that are not preferences", () => {
    function UnknownKey() {
      const { setPreference } = usePreferences();
      return (
        <button type="button" onClick={() => setPreference("enableAds", true)}>
          Inject unknown
        </button>
      );
    }
    render(
      <PreferencesProvider>
        <UnknownKey />
      </PreferencesProvider>,
    );

    act(() => screen.getByText("Inject unknown").click());
    expect(localStorage.getItem("setting-enableAds")).toBeNull();
  });
});

describe("preferences sanitisation", () => {
  it("clamps out-of-range numbers on read", () => {
    localStorage.setItem("setting-seekTime", "9000000000000000");
    localStorage.setItem("setting-subtitleSize", "-40");
    renderStore();

    expect(screen.getByTestId("state")).toHaveTextContent("true:true:default:120");
  });

  it("clamps numbers on write so storage can never hold nonsense", () => {
    renderStore();

    act(() => screen.getByText("Zero seek").click());
    expect(localStorage.getItem("setting-seekTime")).toBe("1");

    act(() => screen.getByText("Huge seek").click());
    expect(localStorage.getItem("setting-seekTime")).toBe("120");
  });

  it("rejects an unknown theme id and keeps a real one", () => {
    localStorage.setItem("setting-theme", JSON.stringify("neon-disco"));
    renderStore();

    expect(screen.getByTestId("state")).toHaveTextContent(":default:");
    expect(document.documentElement.dataset.theme).toBe("default");

    act(() => screen.getByText("Emerald theme").click());
    expect(screen.getByTestId("state")).toHaveTextContent(":emerald:");
    expect(document.documentElement.dataset.theme).toBe("emerald");
    expect(localStorage.getItem("setting-theme")).toBe('"emerald"');
  });

  it("rejects a non-hex subtitle colour on read", () => {
    localStorage.setItem("setting-subtitleColor", JSON.stringify("url(javascript:alert(1))"));
    renderStore();

    expect(screen.getByTestId("subtitle-color")).toHaveTextContent("var(--white)");
  });

  it("normalises a bare hex subtitle colour on read", () => {
    localStorage.setItem("setting-subtitleColor", JSON.stringify("ffff00"));
    renderStore();

    expect(screen.getByTestId("subtitle-color")).toHaveTextContent("#ffff00");
  });

  it("normalises an accent seed and applies the custom theme variables", () => {
    localStorage.setItem("setting-theme", JSON.stringify("custom"));
    localStorage.setItem("setting-accentSeed", JSON.stringify("34d399"));
    renderStore();

    expect(document.documentElement.dataset.theme).toBe("custom");
    expect(document.documentElement.style.getPropertyValue("--theme-global-accentA")).toBe(
      "#34d399",
    );
    expect(document.documentElement.style.getPropertyValue("--accent-primary-rgb")).not.toBe("");
  });

  it("turns a garbage accent seed into no custom accent", () => {
    localStorage.setItem("setting-accentSeed", JSON.stringify("not-a-colour"));
    renderStore();

    expect(document.documentElement.style.getPropertyValue("--theme-global-accentA")).toBe("");
    expect(document.documentElement.dataset.theme).toBe("default");
  });
});

describe("preferences side effects", () => {
  it("marks reduced motion on the document", () => {
    renderStore();
    act(() => screen.getByText("Reduce motion").click());
    expect(document.documentElement.dataset.reduceMotion).toBe("true");
  });

  it("retires keys from removed integrations on boot", () => {
    for (const key of [
      "streamly_trakt",
      "streamly_simkl",
      "setting-enableAds",
      "setting-febboxCookie",
      "setting-snowfall",
      "setting-fallingLeaves",
      "setting-summerGlow",
    ]) {
      localStorage.setItem(key, "stale");
    }
    renderStore();

    for (const key of [
      "streamly_trakt",
      "streamly_simkl",
      "setting-enableAds",
      "setting-febboxCookie",
      "setting-snowfall",
      "setting-fallingLeaves",
      "setting-summerGlow",
    ]) {
      expect(localStorage.getItem(key), key).toBeNull();
    }
  });

  it("applies a language switch to the document and refetches language queries", () => {
    const invalidate = vi.spyOn(queryClient, "invalidateQueries").mockImplementation(() => {});
    function LanguageProbe() {
      const { setPreference } = usePreferences();
      return (
        <button type="button" onClick={() => setPreference("defaultLanguage", "es")}>
          Spanish
        </button>
      );
    }
    render(
      <PreferencesProvider>
        <LanguageProbe />
      </PreferencesProvider>,
    );

    act(() => screen.getByText("Spanish").click());

    expect(document.documentElement.lang).toBe("es");
    expect(localStorage.getItem("setting-defaultLanguage")).toBe('"es"');
    expect(invalidate).toHaveBeenCalledTimes(LANGUAGE_SENSITIVE_QUERY_PREFIXES.length);
    for (const prefix of LANGUAGE_SENSITIVE_QUERY_PREFIXES) {
      expect(invalidate).toHaveBeenCalledWith({ queryKey: prefix });
    }
    invalidate.mockRestore();
  });

  it("syncs a change made in another tab", () => {
    renderStore();

    localStorage.setItem("setting-theme", JSON.stringify("ocean"));
    act(() => {
      window.dispatchEvent(
        new StorageEvent("storage", {
          key: "setting-theme",
          newValue: JSON.stringify("ocean"),
        }),
      );
    });

    expect(screen.getByTestId("state")).toHaveTextContent(":ocean:");
    expect(document.documentElement.dataset.theme).toBe("ocean");
  });

  it("resyncs after a same-tab cloud fill-in", () => {
    renderStore();

    localStorage.setItem("setting-theme", JSON.stringify("midnight"));
    act(() => window.dispatchEvent(new Event("aios_sync_preferences")));

    expect(screen.getByTestId("state")).toHaveTextContent(":midnight:");
  });
});

describe("server order migration", () => {
  it("renames legacy labels and drops retired suffixed rows without moving survivors", () => {
    localStorage.setItem(
      "setting-serverOrder",
      JSON.stringify(["Nebula", "Server 3 (HD)", "Lisbon"]),
    );
    renderStore();

    // Nebula -> Server 2 (Koddo), retired Server 3 is dropped,
    // Lisbon -> Server 1 (RIVO), preserving the saved priority order.
    expect(screen.getByTestId("order")).toHaveTextContent("Server 2 | Server 1");
    expect(localStorage.getItem("setting-serverOrder")).toBe(
      JSON.stringify(["Server 2", "Server 1"]),
    );
  });

  it("drops retired rows and duplicate rows", () => {
    localStorage.setItem(
      "setting-serverOrder",
      JSON.stringify(["Server 8", "Server 1", "Server 1", "Server 99"]),
    );
    renderStore();

    expect(screen.getByTestId("order")).toHaveTextContent(/^Server 1$/);
    expect(screen.getByTestId("order")).not.toHaveTextContent("Server 8");
  });

  it("falls back to the live roster when every saved row is retired", () => {
    localStorage.setItem("setting-serverOrder", JSON.stringify(["Server 99"]));
    renderStore();

    expect(screen.getByTestId("order")).toHaveTextContent(PLAYER_SOURCE_LABELS.join(" | "));
  });

  it("ignores a non-array stored order", () => {
    localStorage.setItem("setting-serverOrder", JSON.stringify({ Server: 1 }));
    renderStore();

    expect(screen.getByTestId("order")).toHaveTextContent(PLAYER_SOURCE_LABELS.join(" | "));
  });
});

describe("preference subscriptions", () => {
  it("does not re-render a consumer when an unrelated key changes", () => {
    let renders = 0;
    function HdWatcher() {
      renders += 1;
      return <span data-testid="hd">{String(usePreferenceValue("hdThumbs"))}</span>;
    }

    render(
      <PreferencesProvider>
        <Probe />
        <HdWatcher />
      </PreferencesProvider>,
    );

    expect(renders).toBe(1);
    act(() => screen.getByText("Emerald theme").click());
    expect(renders).toBe(1);
  });

  it("refuses to read the store outside its provider", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    function Orphan() {
      usePreferences();
      return null;
    }

    expect(() => render(<Orphan />)).toThrow(/must be used inside/);
    error.mockRestore();
  });
});
