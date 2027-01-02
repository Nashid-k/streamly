import React, { useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { ArrowLeft, ArrowUpRight, CloudOff, FolderOpen, Layers, RotateCcw } from "lucide-react";
import SEO from "../components/SEO";
import { ROUTES, buildCollectionHref } from "../constants/routes";
import { fadeUpItem, staggerFast } from "../design-system/motion";
import { useI18n } from "../i18n";
import { useMyCollections, useMyList } from "../hooks/useUserData";
import { fetchPublicCollections, ExploreError } from "../api/publicCollections";
import { Button, PageBanner } from "../ui";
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
    <div className="st-page-with-banner">
      <SEO title={t("explore.title")} description={t("explore.subtitle")} noindex />

      <PageBanner
        eyebrow={
          <>
            <Layers size={11} style={{ marginRight: 6, verticalAlign: "-1px" }} />
            Curated Lists
          </>
        }
        title={t("explore.title")}
        subtitle={t("explore.subtitle")}
        backLink={
          <Link to={ROUTES.WATCHLIST} className="st-provider-back">
            <ArrowLeft size={14} />
            <span>{t("nav.myList") || "My List"}</span>
          </Link>
        }
        meta={
          merged.length > 0 ? (
            <div className="st-wl-stats">
              <div className="st-wl-stat-card">
                <span className="st-wl-stat-num st-mono">{merged.length}</span>
                <span className="st-wl-stat-lbl">Collections</span>
              </div>
            </div>
          ) : null
        }
      />

      <div className="st-page-body">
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
          <div className="st-col-showcase-grid" aria-busy="true">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="st-skel" style={{ height: 140, borderRadius: 14 }} />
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
            className="st-col-showcase-grid"
            variants={staggerFast}
            initial="hidden"
            animate="show"
          >
            {merged.map((collection, idx) => (
              <motion.div key={collection.publicId} variants={fadeUpItem}>
                <Link to={buildCollectionHref(collection.publicId)} className="st-col-showcase-card">
                  <div className="st-col-showcase-accent" aria-hidden="true" />
                  <div className="st-col-showcase-top">
                    <span className="st-col-showcase-num st-mono">
                      {String(idx + 1).padStart(2, "0")}
                    </span>
                    <span className="st-col-showcase-arrow" aria-hidden="true">
                      <ArrowUpRight size={15} />
                    </span>
                  </div>
                  <div className="st-col-showcase-body">
                    <h3 className="st-col-showcase-title">{collection.name}</h3>
                    <span className="st-col-showcase-meta st-mono">
                      <FolderOpen size={12} aria-hidden="true" />
                      {t("explore.itemCount", { count: collectionCount(collection) })}
                    </span>
                  </div>
                </Link>
              </motion.div>
            ))}
          </motion.div>
        )}
      </div>
    </div>
  );
}