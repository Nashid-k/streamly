import React, { useCallback, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import SEO from "../components/SEO";
import { ROUTES } from "../constants/routes";
import { APPS } from "../tvos/data/apps";
import { ProviderApp } from "../tvos/components/ProviderApp";
import { FocusProvider, useFocusManager } from "../tvos/focus/FocusManager";
import { buildTitlePath, buildWatchPath } from "../tvos/streamlyBridge";

const MODE_META = {
  movies: { tab: "movies", title: "Movies" },
  series: { tab: "tv", title: "TV Shows" },
  all: { tab: "home", title: "Discover" },
};

function DiscoveryShell({ mode = "all" }) {
  const navigate = useNavigate();
  const { setSystemCallbacks } = useFocusManager();
  const meta = MODE_META[mode] || MODE_META.all;

  useEffect(() => {
    setSystemCallbacks({
      onBack: () => {
        navigate(ROUTES.HOME);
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
          initialTab={meta.tab}
          onPlayMedia={handlePlayMedia}
          onMoreInfo={handleMoreInfo}
          onOpenSearch={() => navigate(ROUTES.SEARCH)}
          onClose={() => navigate(ROUTES.HOME)}
        />
      </div>
    </div>
  );
}

export default function DiscoveryPage({ mode = "all" }) {
  const meta = MODE_META[mode] || MODE_META.all;
  return (
    <FocusProvider initialScope="app-provider">
      <SEO title={meta.title} />
      <DiscoveryShell mode={mode} />
    </FocusProvider>
  );
}
