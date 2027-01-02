import React, { useCallback, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import SEO from "../components/SEO";
import { useAppAuth } from "../context/auth";
import { HomeView } from "../features/home/HomeView";
import { buildTitlePath, buildWatchPath, toTopShelfItem } from "../tvos/streamlyBridge";
import { progressPct } from "../utils/resumeProgress";

export default function HomePage({ title }) {
  const navigate = useNavigate();
  const { continueWatching } = useAppAuth();

  const continueWatchingItems = useMemo(() => {
    if (!Array.isArray(continueWatching)) return [];

    return continueWatching
      .filter((entry) => entry && entry.deletedAt == null)
      .map((entry) => {
        const rawId = entry.id ?? entry.tmdbId ?? entry._id;
        const itemTitle = entry.title || entry.name || entry.originalTitle;
        if (rawId == null || !itemTitle) return null;

        const normalized = {
          ...entry,
          id: String(rawId),
          title: itemTitle,
          type: entry.type || entry.mediaType || (entry.isSeries ? "tv" : "movie"),
          mediaType: entry.mediaType || entry.type || (entry.isSeries ? "tv" : "movie"),
          tmdbId:
            entry.tmdbId ||
            parseInt(String(rawId).replace(/^tmdb-(?:tv|movie)-/, ""), 10) ||
            undefined,
        };
        const item = toTopShelfItem(normalized);
        return item ? { ...item, progressValue: progressPct(entry) } : null;
      })
      .filter(Boolean)
      .slice(0, 12);
  }, [continueWatching]);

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
      <SEO title={title || "Discover Movies & TV Shows"} />
      <HomeView
        continueWatchingItems={continueWatchingItems}
        onSelectTitle={handleSelectTitle}
        onPlayTitle={handlePlayTitle}
      />
    </>
  );
}
