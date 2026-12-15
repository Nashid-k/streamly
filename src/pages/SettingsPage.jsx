import React, { useCallback, useEffect, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import SEO from "../components/SEO";
import "../tvos/styles/settings.css";
import { ROUTES } from "../constants/routes";
import { ScreenSaver } from "../tvos/components/ScreenSaver";
import { SettingsApp } from "../tvos/components/SettingsApp";
import { FocusProvider, useFocusActions } from "../tvos/focus/FocusManager";
import { useTvosPreferences } from "../tvos/preferences";

function SettingsShell() {
  const location = useLocation();
  const navigate = useNavigate();
  const [animateEntrance] = useState(() => location.key !== "default");
  const [searchParams, setSearchParams] = useSearchParams();
  const { replaceScope, setSystemCallbacks } = useFocusActions();
  const { largerText, toggleLargerText, screenSaverCategory, setScreenSaverCategory } =
    useTvosPreferences();
  const [showScreenSaver, setShowScreenSaver] = useState(false);

  const initialSection = searchParams.get("tab") || "screen-saver";

  const handleSectionChange = useCallback(
    (nextSection) => {
      setSearchParams(
        (prev) => {
          const cur = prev.get("tab") || "screen-saver";
          if (cur === nextSection) return prev;
          const next = new URLSearchParams(prev);
          if (!nextSection || nextSection === "screen-saver") next.delete("tab");
          else next.set("tab", nextSection);
          return next;
        },
        { replace: true },
      );
    },
    [setSearchParams],
  );

  useEffect(() => {
    replaceScope(showScreenSaver ? "screensaver" : "app-settings");
  }, [replaceScope, showScreenSaver]);

  useEffect(() => {
    setSystemCallbacks({
      onBack: () => {
        if (showScreenSaver) {
          setShowScreenSaver(false);
          return true;
        }
        navigate(ROUTES.HOME);
        return true;
      },
    });
  }, [navigate, setSystemCallbacks, showScreenSaver]);

  return (
    <div className="tvos-stage" data-larger-text={largerText ? "true" : "false"}>
      <div className="tvos-app-transition" data-anim={animateEntrance ? "entering" : undefined}>
        <SettingsApp
          initialSection={initialSection}
          onSectionChange={handleSectionChange}
          screenSaverCategory={screenSaverCategory}
          onChangeScreenSaverCategory={setScreenSaverCategory}
          largerText={largerText}
          onToggleLargerText={toggleLargerText}
          onLaunchScreenSaver={() => setShowScreenSaver(true)}
          onClose={() => navigate(ROUTES.HOME)}
        />
      </div>

      {showScreenSaver && (
        <div className="tvos-modal-transition" data-anim="entering">
          <ScreenSaver
            category={screenSaverCategory}
            onChangeCategory={setScreenSaverCategory}
            onDismiss={() => setShowScreenSaver(false)}
          />
        </div>
      )}
    </div>
  );
}

export default function SettingsPage() {
  return (
    <FocusProvider initialScope="app-settings">
      <SEO title="Settings" />
      <SettingsShell />
    </FocusProvider>
  );
}
