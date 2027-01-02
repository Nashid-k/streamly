import React, { useCallback } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import SEO from "../components/SEO";
import { ROUTES } from "../constants/routes";
import { DiscoverView } from "../features/discover/DiscoverView";
import { buildTitlePath, buildWatchPath } from "../tvos/streamlyBridge";

const MODE_META = {
  movies: { title: "Movies" },
  series: { title: "TV Shows" },
  all: { title: "Discover" },
};

const TAB_ROUTES = {
  home: ROUTES.DISCOVER,
  movies: ROUTES.MOVIES,
  tv: ROUTES.SERIES,
};

export default function DiscoveryPage({ mode = "all" }) {
  const navigate = useNavigate();
  const location = useLocation();
  const meta = MODE_META[mode] || MODE_META.all;

  const handleTabChange = useCallback(
    (tab) => {
      const next = TAB_ROUTES[tab];
      if (next && next !== location.pathname) navigate(next, { replace: true });
    },
    [location.pathname, navigate],
  );

  const handlePlayTitle = useCallback(
    (item) => {
      const { path, state } = buildWatchPath(item);
      navigate(path, { state });
    },
    [navigate],
  );

  const handleSelectTitle = useCallback(
    (item) => {
      const { path, state } = buildTitlePath(item);
      navigate(path, { state });
    },
    [navigate],
  );

  return (
    <>
      <SEO title={meta.title} />
      <DiscoverView
        mode={mode}
        onTabChange={handleTabChange}
        onSelectTitle={handleSelectTitle}
        onPlayTitle={handlePlayTitle}
      />
    </>
  );
}
