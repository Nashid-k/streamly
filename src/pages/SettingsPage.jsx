import React, { useCallback } from "react";
import { useSearchParams } from "react-router-dom";
import SEO from "../components/SEO";
import { SettingsView } from "../features/settings/SettingsView";
import { useTvosPreferences } from "../tvos/preferences";

export default function SettingsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { largerText, toggleLargerText } = useTvosPreferences();

  const section = searchParams.get("tab") || "playback";

  const handleSectionChange = useCallback(
    (nextSection) => {
      setSearchParams(
        (prev) => {
          const cur = prev.get("tab") || "playback";
          if (cur === nextSection) return prev;
          const next = new URLSearchParams(prev);
          if (!nextSection || nextSection === "playback") next.delete("tab");
          else next.set("tab", nextSection);
          return next;
        },
        { replace: true },
      );
    },
    [setSearchParams],
  );

  return (
    <>
      <SEO title="Settings" description="Playback, subtitles, and appearance settings for Streamly." noindex />
      <SettingsView
        section={section}
        onSectionChange={handleSectionChange}
        largerText={largerText}
        onToggleLargerText={toggleLargerText}
      />
    </>
  );
}
