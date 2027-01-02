import React, { useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { ArrowLeft, CloudOff, FolderOpen, RotateCcw } from "lucide-react";
import SEO from "../components/SEO";
import { ROUTES, buildCollectionHref } from "../constants/routes";
import { fadeUpItem, staggerFast } from "../design-system/motion";
import { useI18n } from "../i18n";
import { useMyCollections, useMyList } from "../hooks/useUserData";
import { fetchPublicCollections, ExploreError } from "../api/publicCollections";
import { Button } from "../ui";
import { logWarn } from "../utils/debugLogger";

export default function ExploreCollectionsPage() {
  const { t } = useI18n();
  const { publicCollections } = useMyCollections();
  const { myList } = useMyList();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const {
    data: remoteCollections = [],
    isLoading,
    error: queryError,
    refetch,
  } = useQuery({
    queryKey: ["public-collections"],
    queryFn: ({ signal }) => fetchPublicCollections({ signal }),
    staleTime: 5 * 60 * 1000,
    retry: false,
  });

  useEffect(() => {
    if (queryError) {
      logWarn("publicCollections", "Explore listing failed.", { message: queryError?.message });
    }
  }, [queryError]);

  const loadError = queryError
    ? queryError instanceof ExploreError
      ? queryError
      : new ExploreError(queryError?.message || "Unknown error")
    : null;

  const merged = useMemo(() => {
    const map = new Map();
    for (const c of publicCollections) {
      if (c?.publicId) map.set(c.publicId, c);
    }
    for (const c of remoteCollections) {
      if (c?.publicId && !map.has(c.publicId)) map.set(c.publicId, c);
    }
    return [...map.values()];
  }, [publicCollections, remoteCollections]);

  const liveIds = useMemo(() => new Set((myList || []).map((m) => m.id)), [myList]);
  const collectionCount = (collection) =>
    Array.isArray(collection.itemIds)
      ? collection.itemIds.filter((id) => liveIds.has(id)).length
      : collection.itemCount ?? 0;

  return (
    <div className="st-page-container">
      <SEO title={t("explore.title")} description={t("explore.subtitle")} noindex />

      <header className="st-page-header">
        <div>
          <Link to={ROUTES.WATCHLIST} className="st-provider-back" style={{ marginBottom: 14 }}>
            <ArrowLeft size={14} />
            <span>{t("nav.myList") || "My List"}</span>
          </Link>
          <span className="st-eyebrow" style={{ display: "block" }}>Collections</span>
          <h1 className="st-page-title">{t("explore.title")}</h1>
          <p className="st-page-subtitle">{t("explore.subtitle")}</p>
        </div>
      </header>

      {loadError && (
        <div className="st-error-banner">
          <div style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 600, fontSize: 14 }}>
            <CloudOff size={16} />
            <span>{t("explore.errorTitle")}</span>
          </div>
          <p style={{ margin: 0, fontSize: 13.5, color: "var(--st-ink-secondary)" }}>
            {t("explore.errorMessage")}
          </p>
          <Button variant="ghost" size="sm" onClick={() => refetch()}>
            <RotateCcw size={14} />
            {t("explore.retry")}
          </Button>
        </div>
      )}

      {loadError && merged.length === 0 ? null : isLoading && merged.length === 0 ? (
        <div className="st-collections-grid" aria-busy="true">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="st-skel" style={{ height: 78 }} />
          ))}
        </div>
      ) : merged.length === 0 ? (
        <div className="st-empty-state">
          <FolderOpen size={28} color="var(--st-ink-muted)" />
          <h2>No collections yet</h2>
          <p>{t("explore.empty")}</p>
        </div>
      ) : (
        <motion.div
          className="st-collections-grid"
          variants={staggerFast}
          initial="hidden"
          animate="show"
        >
          {merged.map((collection) => (
            <motion.div key={collection.publicId} variants={fadeUpItem}>
              <Link to={buildCollectionHref(collection.publicId)} className="st-collection-card">
                <span className="st-collection-icon">
                  <FolderOpen size={18} />
                </span>
                <span style={{ minWidth: 0 }}>
                  <span
                    style={{
                      display: "block",
                      fontSize: 14.5,
                      fontWeight: 600,
                      color: "var(--st-ink)",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {collection.name}
                  </span>
                  <span style={{ display: "block", fontSize: 12.5, color: "var(--st-ink-muted)" }}>
                    {t("explore.itemCount", { count: collectionCount(collection) })}
                  </span>
                </span>
              </Link>
            </motion.div>
          ))}
        </motion.div>
      )}
    </div>
  );
}
