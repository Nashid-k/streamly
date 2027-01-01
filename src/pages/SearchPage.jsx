import React, { useCallback, useEffect, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import SEO from "../components/SEO";
import { ROUTES, buildGenreHref, buildProviderHref } from "../constants/routes";
import { useAppAuth } from "../context/auth";
import { APPS } from "../tvos/data/apps";
import { SearchInterface } from "../tvos/components/SearchInterface";
import { FocusProvider, useFocusActions } from "../tvos/focus/FocusManager";
import { buildPersonPath, buildTitlePath, buildWatchPath } from "../tvos/streamlyBridge";

const VALID_TYPES = new Set(["all", "movie", "tv", "people", "music", "apps"]);

function SearchShell() {
  const navigate = useNavigate();
  const location = useLocation();
  const [animateEntrance] = useState(() => location.key !== "default");
  const [searchParams, setSearchParams] = useSearchParams();
  const { setSystemCallbacks } = useFocusActions();
  const { searchHistory, addSearch, removeSearch, clearSearchHistory } = useAppAuth();

  const initialQuery = searchParams.get("q") || "";
  const rawType = searchParams.get("type") || "all";
  const initialCategory = VALID_TYPES.has(rawType) ? rawType : "all";

  const goBack = useCallback(() => {
    if (location.key !== "default") navigate(-1);
    else navigate(ROUTES.HOME);
  }, [location.key, navigate]);

  useEffect(() => {
    setSystemCallbacks({
      onBack: () => {
        goBack();
        return true;
      },
    });
  }, [goBack, setSystemCallbacks]);

  const handleQueryStateChange = useCallback(
    (nextQuery, nextCategory) => {
      setSearchParams(
        (prev) => {
          const curQ = prev.get("q") || "";
          const curType = prev.get("type") || "all";
          if (curQ === nextQuery && curType === nextCategory) return prev;
          const next = new URLSearchParams();
          if (nextQuery) next.set("q", nextQuery);
          if (nextCategory && nextCategory !== "all") next.set("type", nextCategory);
          return next;
        },
        { replace: true },
      );
    },
    [setSearchParams],
  );

  const handleOpenApp = useCallback(
    (appId) => {
      if (appId === "settings") {
        navigate(ROUTES.SETTINGS);
        return;
      }
      if (appId === "apple-music") {
        navigate(ROUTES.MUSIC);
        return;
      }
      const app = APPS.find((a) => a.id === appId);
      if (app?.tmdbProviderId) {
        navigate(buildProviderHref(app));
        return;
      }
      navigate(ROUTES.DISCOVER);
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

  const handlePlayMedia = useCallback(
    (item) => {
      const { path, state } = buildWatchPath(item);
      navigate(path, { state });
    },
    [navigate],
  );

  const handleOpenPerson = useCallback(
    (person) => {
      navigate(buildPersonPath(person));
    },
    [navigate],
  );

  const handleBrowseGenre = useCallback(
    (genre) => {
      navigate(buildGenreHref(genre));
    },
    [navigate],
  );

  return (
    <div className="tvos-stage">
      <div className="tvos-modal-transition" data-anim={animateEntrance ? "entering" : undefined}>
        <SearchInterface
          initialQuery={initialQuery}
          initialCategory={initialCategory}
          onQueryStateChange={handleQueryStateChange}
          onOpenApp={handleOpenApp}
          onMoreInfo={handleMoreInfo}
          onPlayMedia={handlePlayMedia}
          onOpenPerson={handleOpenPerson}
          onBrowseGenre={handleBrowseGenre}
          searchHistory={searchHistory}
          onAddSearch={addSearch}
          onRemoveSearch={removeSearch}
          onClearSearchHistory={clearSearchHistory}
          onClose={goBack}
        />
      </div>
    </div>
  );
}

export default function SearchPage() {
  return (
    <FocusProvider initialScope="search">
      <SEO title="Search" />
      <SearchShell />
    </FocusProvider>
  );
}
