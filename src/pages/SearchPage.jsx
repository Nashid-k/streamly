import React, { useCallback } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import SEO from "../components/SEO";
import { useAppAuth } from "../context/auth";
import { SearchView } from "../features/search/SearchView";
import { buildPersonPath, buildTitlePath, buildWatchPath } from "../tvos/streamlyBridge";

const VALID_TYPES = new Set(["all", "movie", "tv", "people", "apps"]);

export default function SearchPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { searchHistory, addSearch, removeSearch, clearSearchHistory } = useAppAuth();

  const initialQuery = searchParams.get("q") || "";
  const rawType = searchParams.get("type") || "all";
  const initialCategory = VALID_TYPES.has(rawType) ? rawType : "all";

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

  const handleSelectTitle = useCallback(
    (item) => {
      const { path, state } = buildTitlePath(item);
      navigate(path, { state });
    },
    [navigate],
  );

  const handlePlayTitle = useCallback(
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

  return (
    <>
      <SEO title="Search" />
      <SearchView
        initialQuery={initialQuery}
        initialCategory={initialCategory}
        onQueryStateChange={handleQueryStateChange}
        onSelectTitle={handleSelectTitle}
        onPlayTitle={handlePlayTitle}
        onOpenPerson={handleOpenPerson}
        searchHistory={searchHistory}
        onAddSearch={addSearch}
        onRemoveSearch={removeSearch}
        onClearSearchHistory={clearSearchHistory}
      />
    </>
  );
}
