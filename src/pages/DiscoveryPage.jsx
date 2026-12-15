import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import SEO from "../components/SEO";
import { ROUTES } from "../constants/routes";
import { APPS } from "../tvos/data/apps";
import { ProviderApp } from "../tvos/components/ProviderApp";
import { FocusProvider, useFocusActions } from "../tvos/focus/FocusManager";
import { buildTitlePath, buildWatchPath } from "../tvos/streamlyBridge";

const MODE_META = {
  movies: { tab: "movies", title: "Movies", catalogMode: "movies" },
  series: { tab: "tv", title: "TV Shows", catalogMode: "series" },
  all: { tab: "home", title: "Discover", catalogMode: "discover" },
};

/* Tabs are routes, not hidden state: switching to TV Shows must put /series
   in the address bar (and light the Shows nav pill) so refresh/back restore
   the same surface. */
const TAB_ROUTES = {
  home: ROUTES.DISCOVER,
  movies: ROUTES.MOVIES,
  tv: ROUTES.SERIES,
};

function DiscoveryShell({ mode = "all" }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [animateEntrance] = useState(() => location.key !== "default");
  const { setSystemCallbacks } = useFocusActions();
  const meta = MODE_META[mode] || MODE_META.all;

  const handleTabChange = useCallback(
    (tab) => {
      const next = TAB_ROUTES[tab];
      if (next && next !== location.pathname) navigate(next, { replace: true });
    },
    [location.pathname, navigate],
  );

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
      <div className="tvos-app-transition" data-anim={animateEntrance ? "entering" : undefined}>
        <ProviderApp
          app={APPS[0]}
          initialTab={meta.tab}
          catalogMode={meta.catalogMode}
          onTabChange={handleTabChange}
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
