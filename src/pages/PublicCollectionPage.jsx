import React, { useEffect, useMemo } from "react";
import { useParams, Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, CloudOff, FolderOpen, RotateCcw } from "lucide-react";
import AmbientBackground from "../components/AmbientBackground";
import HomeCard from "../components/home/HomeCard";
import MovieCardSkeleton from "../components/MovieCardSkeleton";
import SEO from "../components/SEO";
import { ROUTES } from "../constants/routes";
import { useI18n } from "../i18n";
import { useMyCollections } from "../hooks/useUserData";
import { useAppAuth } from "../context/auth";
import { fetchPublicCollection } from "../api/publicCollections";
import { movieService } from "../api/movieService";

// Hard cap matching the server-side itemIds limit (api/sync.js). A hostile or
// bloated payload can no longer explode into an unbounded TMDB request storm.
const MAX_ITEMS = 300;

// Fetched with bounded concurrency and stored in the shared React Query cache —
// the old raw Promise.all hit TMDB once per item on EVERY visit, bypassing it.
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

export default function PublicCollectionPage() {
  const { publicId } = useParams();
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const { getPublicCollection } = useMyCollections();
  const { myList } = useAppAuth();

  // Local public collection (the viewer's own device).
  const local = useMemo(() => getPublicCollection(publicId), [getPublicCollection, publicId]);

    // Remote public collection (any user's public list, fetched by publicId). React
    // Query owns loading/error/retry — no more blank-page null while in flight.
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

  // Page title + share metadata for the shared link (old page never set one).
  const seoTitle = collection?.name
    ? `${collection.name} — ${t("explore.title")}`
    : t("explore.title");
  const seoDescription = collection
    ? t("explore.itemCount", {
        count: Array.isArray(collection.itemIds) ? collection.itemIds.length : 0,
      })
    : t("explore.subtitle");

  // Remote items query — declared before the items memo below (hooks must
  // not be conditional; enabled gates the actual fetching).
  const remoteItemsQuery = useQuery({
    queryKey: ["public-collection-items", publicId, collection?.publicId],
    queryFn: () => fetchCollectionItems(collection?.itemIds || [], queryClient),
    enabled: Boolean(!local && collection && Array.isArray(collection.itemIds)),
    staleTime: 10 * 60 * 1000,
    retry: false,
  });

    // Resolve the collection's items: the viewer's own list matches their saved
    // myList, a remote one uses the items fetched (and cached) from TMDB above.
  const items = useMemo(() => {
    if (!collection) return [];
    const ids = new Set(collection.itemIds || []);
    if (local) {
      return myList.filter((m) => ids.has(m.id));
    }
    return remoteItemsQuery.data || [];
  }, [collection, local, myList, remoteItemsQuery.data]);

  if (remoteError && !collection) {
    return (
      <AmbientBackground>
        <SEO title={seoTitle} description={seoDescription} />
        <div className="main-content content-page content-page--collection">
          <div className="content-page__inner">
            <div>
              <Link to={ROUTES.COLLECTIONS} className="lk page-back">
                <ArrowLeft size={15} />
                {t("explore.title")}
              </Link>
            </div>
            <div className="flex flex-col items-start gap-3 rounded-2xl border border-red-500/30 bg-red-500/10 p-4 md:p-5 backdrop-blur-xl">
              <div className="flex items-center gap-2 text-sm font-medium text-red-300">
                <CloudOff size={16} />
                {t("explore.errorTitle")}
              </div>
              <p className="text-sm text-white/65">{t("explore.errorMessage")}</p>
              <button
                type="button"
                onClick={() => remoteQuery.refetch()}
                className="browse-pill glass"
              >
                <RotateCcw size={14} />
                {t("explore.retry")}
              </button>
            </div>
          </div>
        </div>
      </AmbientBackground>
    );
  }

  if (!collection) {
    // Remote lookup still in flight — show a skeleton, never a blank null.
    return (
      <AmbientBackground>
        <SEO title={seoTitle} description={seoDescription} />
        <div className="main-content content-page content-page--collection" aria-busy="true">
          <div className="content-page__inner">
            <div>
              <Link to={ROUTES.COLLECTIONS} className="lk page-back">
                <ArrowLeft size={15} />
                {t("explore.title")}
              </Link>
            </div>
            <div className="h-10 w-64 sk rounded-xl" aria-hidden="true" />
            <div className="home-rails-section content-grid-section">
              <div className="gr">
                {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
                  <MovieCardSkeleton key={i} />
                ))}
              </div>
            </div>
          </div>
        </div>
      </AmbientBackground>
    );
  }

  const itemCount = Array.isArray(collection.itemIds) ? collection.itemIds.length : 0;
  const itemsMissing = !local && itemCount > 0 && items.length < itemCount;

  return (
    <AmbientBackground>
      <SEO title={seoTitle} description={seoDescription} />
      <div className="main-content content-page content-page--collection">
        <div className="content-page__inner">
          <div>
            <Link to={ROUTES.COLLECTIONS} className="lk page-back">
              <ArrowLeft size={15} />
              {t("explore.title")}
            </Link>
          </div>

          <header className="content-page-header">
            <div className="flex items-start gap-3.5">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/[0.07] mt-1">
                <FolderOpen size={20} />
              </span>
              <div className="content-page-header__copy">
                <h1 className="ph">{collection.name}</h1>
                <p className="pp">{t("explore.itemCount", { count: itemCount })}</p>
                {itemsMissing && (
                  <p className="mt-1 text-xs text-white/55">
                    {t("explore.someItemsUnavailable")}
                  </p>
                )}
              </div>
            </div>
          </header>

          {items.length === 0 ? (
            remoteItemsQuery.isFetching && !local ? (
              <div className="home-rails-section content-grid-section" aria-busy="true">
                <div className="gr">
                  {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
                    <MovieCardSkeleton key={i} />
                  ))}
                </div>
              </div>
            ) : (
              <p className="pp">{t("explore.empty")}</p>
            )
          ) : (
            <div className="home-rails-section content-grid-section">
              <div className="gr">
                {items.map((movie, index) => (
                  <div
                    key={movie.id}



                  >
                    <HomeCard
                      movie={movie}
                      index={index % 20}
                      eager={index < 12}
                      detailToken={`public-col-${publicId}:${index}:${movie.id}`}
                    />
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </AmbientBackground>
  );
}
