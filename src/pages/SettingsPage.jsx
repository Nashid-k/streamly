import React, { useCallback, useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import SEO from "../components/SEO";
import { ROUTES } from "../constants/routes";
import { ScreenSaver } from "../tvos/components/ScreenSaver";
import { SettingsApp } from "../tvos/components/SettingsApp";
import { FocusProvider, useFocusManager } from "../tvos/focus/FocusManager";

function SettingsShell() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { replaceScope, setSystemCallbacks } = useFocusManager();
  const [screenSaverCategory, setScreenSaverCategory] = useState("aerials");
  const [largerText, setLargerText] = useState(false);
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
      <div className="tvos-app-transition" data-anim="entering">
        <SettingsApp
          initialSection={initialSection}
          onSectionChange={handleSectionChange}
          screenSaverCategory={screenSaverCategory}
          onChangeScreenSaverCategory={setScreenSaverCategory}
          largerText={largerText}
          onToggleLargerText={() => setLargerText((v) => !v)}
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
