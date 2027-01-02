import React, { useCallback, useEffect, useMemo } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { ArrowLeft, CloudOff, FolderOpen, RotateCcw } from "lucide-react";
import SEO from "../components/SEO";
import { ROUTES, buildTitleHref } from "../constants/routes";
import { fadeUpItem, staggerFast } from "../design-system/motion";
import { useI18n } from "../i18n";
import { useMyCollections } from "../hooks/useUserData";
import { useAppAuth } from "../context/auth";
import { fetchPublicCollection } from "../api/publicCollections";
import { movieService } from "../api/movieService";
import { Button, PageBanner, SkeletonRankGrid } from "../ui";

const MAX_ITEMS = 300;

async function fetchCollectionItems(itemIds, queryClient) {
  const ids = [...new Set(itemIds)].slice(0, MAX_ITEMS);
  const results = [];
  const CONCURRENCY = 6;
  let cursor = 0;
  async function worker() {
    while (cursor < ids.length) {
      const id = ids[cursor++];
      try {
        const item = await queryClient.ensureQueryData({
          queryKey: ["movie", id],
          queryFn: () => movieService.getMovieDetails(id),
          staleTime: 10 * 60 * 1000,
        });
        results.push({ id, item });
      } catch {
        results.push({ id, item: null });
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, ids.length) }, worker));
  return results.filter((r) => r.item).map((r) => r.item);
}

function toCardItem(movie) {
  const isTv = Boolean(movie?.isSeries || movie?.mediaType === "tv" || String(movie?.id || "").startsWith("tmdb-tv-"));
  const tmdbId =
    movie?.tmdbId || parseInt(String(movie?.id || "").replace(/^tmdb-(?:tv|movie)-/, ""), 10) || undefined;
  return {
    ...movie,
    id: movie?.id,
    tmdbId,
    mediaType: isTv ? "tv" : "movie",
    title: movie?.title || movie?.name || "Untitled",
    posterUrl: movie?.posterUrl || movie?.poster || null,
    backdropUrl: movie?.backdropUrl || movie?.backdrop || null,
    voteAverage: Number(movie?.imdbRating || movie?.voteAverage || 0),
    releaseYear: String(movie?.releaseYear || movie?.year || ""),
  };
}

export default function PublicCollectionPage() {
  const { publicId } = useParams();
  const navigate = useNavigate();
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const { getPublicCollection } = useMyCollections();
  const { myList } = useAppAuth();

  const local = useMemo(() => getPublicCollection(publicId), [getPublicCollection, publicId]);

  const remoteQuery = useQuery({
    queryKey: ["public-collection", publicId],
    queryFn: ({ signal }) => fetchPublicCollection(publicId, { signal }),
    enabled: Boolean(publicId) && !local,
    staleTime: 5 * 60 * 1000,
    retry: false,
  });
  const remoteCollection = remoteQuery.data || null;
  const remoteError = remoteQuery.error;

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [publicId]);

  const collection = local || remoteCollection;

  const seoTitle = collection?.name
    ? `${collection.name} — ${t("explore.title")}`
    : t("explore.title");
  const seoDescription = collection
    ? t("explore.itemCount", {
        count: Array.isArray(collection.itemIds) ? collection.itemIds.length : 0,
      })
    : t("explore.subtitle");

  const remoteItemsQuery = useQuery({
    queryKey: ["public-collection-items", publicId, collection?.publicId],
    queryFn: () => fetchCollectionItems(collection?.itemIds || [], queryClient),
    enabled: Boolean(!local && collection && Array.isArray(collection.itemIds)),
    staleTime: 10 * 60 * 1000,
    retry: false,
  });

  const items = useMemo(() => {
    if (!collection) return [];
    const ids = new Set(collection.itemIds || []);
    if (local) return myList.filter((m) => ids.has(m.id));
    return remoteItemsQuery.data || [];
  }, [collection, local, myList, remoteItemsQuery.data]);

  const openTitle = useCallback(
    (movie) => {
      const card = toCardItem(movie);
      navigate(buildTitleHref(card), { state: { movie, item: card } });
    },
    [navigate],
  );

  const bannerBackdrop =
    items.find((m) => m?.backdropUrl || m?.backdrop)?.backdropUrl ||
    items.find((m) => m?.backdrop)?.backdrop ||
    "";

  if (remoteError && !collection) {
    return (
      <div className="st-page-with-banner">
        <SEO title={seoTitle} description={seoDescription} />
        <PageBanner
          compact
          eyebrow="Collection"
          title={t("explore.title")}
          backLink={
            <Link to={ROUTES.COLLECTIONS} className="st-provider-back">
              <ArrowLeft size={14} />
              <span>{t("explore.title")}</span>
            </Link>
          }
        />
        <div className="st-page-body">
          <div className="st-error-banner">
            <div style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 600 }}>
              <CloudOff size={16} />
              <span>{t("explore.errorTitle")}</span>
            </div>
            <p style={{ margin: 0, fontSize: 13.5, color: "var(--st-ink-secondary)" }}>
              {t("explore.errorMessage")}
            </p>
            <Button variant="ghost" size="sm" onClick={() => remoteQuery.refetch()}>
              <RotateCcw size={14} />
              {t("explore.retry")}
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (!collection) {
    return (
      <div className="st-page-with-banner" aria-busy="true">
        <SEO title={seoTitle} description={seoDescription} />
        <PageBanner
          compact
          eyebrow="Collection"
          title="Loading collection…"
          backLink={
            <Link to={ROUTES.COLLECTIONS} className="st-provider-back">
              <ArrowLeft size={14} />
              <span>{t("explore.title")}</span>
            </Link>
          }
        />
        <div className="st-page-body">
          <SkeletonRankGrid count={8} />
        </div>
      </div>
    );
  }

  const itemCount = Array.isArray(collection.itemIds) ? collection.itemIds.length : 0;
  const itemsMissing = !local && itemCount > 0 && items.length < itemCount;

  return (
    <div className="st-page-with-banner">
      <SEO title={seoTitle} description={seoDescription} />

      <PageBanner
        eyebrow="Shared Collection"
        title={collection.name}
        subtitle={
          itemsMissing
            ? `${t("explore.itemCount", { count: itemCount })} · ${t("explore.someItemsUnavailable")}`
            : t("explore.itemCount", { count: itemCount })
        }
        backdropUrl={bannerBackdrop}
        backLink={
          <Link to={ROUTES.COLLECTIONS} className="st-provider-back">
            <ArrowLeft size={14} />
            <span>{t("explore.title")}</span>
          </Link>
        }
        meta={
          <div className="st-wl-stats">
            <div className="st-wl-stat-card">
              <span className="st-wl-stat-num st-mono">{itemCount}</span>
              <span className="st-wl-stat-lbl">Titles</span>
            </div>
          </div>
        }
      />

      <div className="st-page-body">
        {items.length === 0 ? (
          remoteItemsQuery.isFetching && !local ? (
            <SkeletonRankGrid count={8} />
          ) : (
            <div className="st-empty-state">
              <FolderOpen size={28} color="var(--st-ink-muted)" />
              <h2>Empty collection</h2>
              <p>{t("explore.empty")}</p>
            </div>
          )
        ) : (
          <motion.div
            className="st-rank-grid"
            variants={staggerFast}
            initial="hidden"
            animate="show"
          >
            {items.map((movie, idx) => {
              const card = toCardItem(movie);
              return (
                <motion.article
                  key={movie.id}
                  variants={fadeUpItem}
                  className="st-rank-card"
                  role="button"
                  tabIndex={0}
                  aria-label={card.title}
                  onClick={() => openTitle(movie)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      openTitle(movie);
                    }
                  }}
                >
                  <div className="st-rank-card-art">
                    {card.posterUrl && <img src={card.posterUrl} alt="" loading="lazy" />}
                    <span className="st-rank-card-num st-mono">
                      {String(idx + 1).padStart(2, "0")}
                    </span>
                  </div>
                  <div className="st-rank-card-body">
                    <h3 className="st-rank-card-title">{card.title}</h3>
                    <div className="st-rank-card-meta st-mono">
                      <span>{card.releaseYear || (card.mediaType === "tv" ? "Series" : "Film")}</span>
                      {card.voteAverage > 0 && (
                        <span className="st-rank-card-rating">★ {card.voteAverage.toFixed(1)}</span>
                      )}
                    </div>
                  </div>
                </motion.article>
              );
            })}
          </motion.div>
        )}
      </div>
    </div>
  );
}