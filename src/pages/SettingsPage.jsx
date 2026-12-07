import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import SEO from "../components/SEO";
import { ScreenSaver } from "../tvos/components/ScreenSaver";
import { SettingsApp } from "../tvos/components/SettingsApp";
import { FocusProvider, useFocusManager } from "../tvos/focus/FocusManager";

function SettingsShell() {
  const navigate = useNavigate();
  const { replaceScope, setSystemCallbacks } = useFocusManager();
  const [screenSaverCategory, setScreenSaverCategory] = useState("aerials");
  const [hiResLossless, setHiResLossless] = useState(true);
  const [largerText, setLargerText] = useState(false);
  const [showScreenSaver, setShowScreenSaver] = useState(false);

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
        navigate("/");
        return true;
      },
    });
  }, [navigate, setSystemCallbacks, showScreenSaver]);

  return (
    <div className="tvos-stage" data-larger-text={largerText ? "true" : "false"}>
      <div className="tvos-app-transition" data-anim="entering">
        <SettingsApp
          screenSaverCategory={screenSaverCategory}
          onChangeScreenSaverCategory={setScreenSaverCategory}
          hiResLossless={hiResLossless}
          onToggleHiRes={() => setHiResLossless((v) => !v)}
          largerText={largerText}
          onToggleLargerText={() => setLargerText((v) => !v)}
          onLaunchScreenSaver={() => setShowScreenSaver(true)}
          onClose={() => navigate("/")}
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
