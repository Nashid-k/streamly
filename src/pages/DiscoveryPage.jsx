import React, { useCallback, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import SEO from "../components/SEO";
import { APPS } from "../tvos/data/apps";
import { ProviderApp } from "../tvos/components/ProviderApp";
import { FocusProvider, useFocusManager } from "../tvos/focus/FocusManager";
import { buildTitlePath, buildWatchPath } from "../tvos/streamlyBridge";

function DiscoveryShell() {
  const navigate = useNavigate();
  const { setSystemCallbacks } = useFocusManager();

  useEffect(() => {
    setSystemCallbacks({
      onBack: () => {
        navigate("/");
        return true;
      },
    });
  }, [navigate, setSystemCallbacks]);

  const handlePlayMedia = useCallback(
    (item) => {
      const { path, state } = buildWatchPath(item);
      navigate(path, { state });
    },
    [navigate],
  );

  const handleMoreInfo = useCallback(
    (item) => {
      const { path, state } = buildTitlePath(item);
      navigate(path, { state });
    },
    [navigate],
  );

  return (
    <div className="tvos-stage">
      <div className="tvos-app-transition" data-anim="entering">
        <ProviderApp
          app={APPS[0]}
          onPlayMedia={handlePlayMedia}
          onMoreInfo={handleMoreInfo}
          onOpenSearch={() => navigate("/search")}
          onClose={() => navigate("/")}
        />
      </div>
    </div>
  );
}

export default function DiscoveryPage() {
  return (
    <FocusProvider initialScope="app-provider">
      <SEO title="Discover" />
      <DiscoveryShell />
    </FocusProvider>
  );
}
