import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { CloudOff, FolderOpen, RotateCcw, ArrowLeft } from "lucide-react";
import AmbientBackground from "../components/AmbientBackground";
import SEO from "../components/SEO";
import { useI18n } from "../i18n";
import { useMyCollections, useMyList } from "../hooks/useUserData";
import { fetchPublicCollections, ExploreError } from "../api/publicCollections";
import { logWarn } from "../utils/debugLogger";

export default function ExploreCollectionsPage() {
  const { t } = useI18n();
  const { publicCollections } = useMyCollections();
  const { myList } = useMyList();
  const [remoteCollections, setRemoteCollections] = useState([]);
  const [loadError, setLoadError] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [retryToken, setRetryToken] = useState(0);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setIsLoading(true);
    setLoadError(null);
    fetchPublicCollections({ signal: controller.signal })
      .then(setRemoteCollections)
      .catch((error) => {
        if (error?.name === "AbortError") return;
        if (error instanceof ExploreError) {
          setLoadError(error);
          logWarn("publicCollections", "Explore listing failed.", { message: error?.message });
        } else {
          setLoadError(new ExploreError(error?.message || "Unknown error"));
        }
      })
      .finally(() => setIsLoading(false));
    return () => controller.abort();
  }, [retryToken]);

  const retry = useCallback(() => setRetryToken((n) => n + 1), []);

  // Merge the viewer's own public collections with every user's public
  // collections from the backend, deduped by publicId (own copy wins — it
  // carries the local itemIds). Anonymous: no owner identity shown anywhere.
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

  // Own public lists carry local itemIds; a title removed from My List leaves a
  // dangling id there, so the displayed count intersects the live list. Remote
  // lists carry only a server-side itemCount and are shown as-is.
  const liveIds = useMemo(() => new Set((myList || []).map((m) => m.id)), [myList]);
  const collectionCount = (collection) =>
    Array.isArray(collection.itemIds)
      ? collection.itemIds.filter((id) => liveIds.has(id)).length
      : collection.itemCount ?? 0;

  return (
    <AmbientBackground fallback>
      <SEO title={t("explore.title")} description={t("explore.subtitle")} noindex />
      <div className="main-content content-page content-page--collection">
        <div className="content-page__inner">
          <div>
            <Link to="/watchlist" className="lk page-back">
              <ArrowLeft size={15} />
              {t("nav.myList") || "My List"}
            </Link>
          </div>
          <header className="content-page-header" style={{ paddingBottom: "18px" }}>
            <div className="content-page-header__copy">
              <h1 className="ph">{t("explore.title")}</h1>
              <p className="pp">{t("explore.subtitle")}</p>
            </div>
          </header>

          {loadError && (
            <div className="flex flex-col items-start gap-3 rounded-2xl border border-red-500/30 bg-red-500/10 p-4 md:p-5 backdrop-blur-xl">
              <div className="flex items-center gap-2 text-sm font-medium text-red-300">
                <CloudOff size={16} />
                {t("explore.errorTitle")}
              </div>
              <p className="text-sm text-white/65">{t("explore.errorMessage")}</p>
              <button
                type="button"
                onClick={retry}
                className="browse-pill glass"
              >
                <RotateCcw size={14} />
                {t("explore.retry")}
              </button>
            </div>
          )}

          {/* The viewer's OWN public lists live in localStorage: a remote outage
              must not hide them. They render below the error note; the misleading
              "nothing published yet" copy is suppressed while the remote list is
              unknown. */}
          {loadError && merged.length === 0 ? null : isLoading && merged.length === 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4" aria-busy="true">
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="sk h-[78px] rounded-[18px]" aria-hidden="true" />
              ))}
            </div>
          ) : merged.length === 0 ? (
            <p className="pp">{t("explore.empty")}</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {merged.map((collection, index) => (
                <motion.div
                  key={collection.publicId}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: Math.min(index * 0.04, 0.3) }}
                >
                  <Link
                    to={`/collections/${collection.publicId}`}
                    className="flex items-center gap-3.5 rounded-[18px] border border-white/10 bg-white/[0.045] p-4 backdrop-blur-xl transition-colors duration-300 hover:bg-white/[0.09] hover:border-white/20"
                    style={{ boxShadow: "inset 0 1px 0 rgba(255, 255, 255, 0.08)" }}
                  >
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/[0.07]">
                      <FolderOpen size={18} />
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold text-white">
                        {collection.name}
                      </span>
                      <span className="block text-xs text-white/60">
                        {t("explore.itemCount", {
                          count: collectionCount(collection),
                        })}
                      </span>
                    </span>
                  </Link>
                </motion.div>
              ))}
            </div>
          )}
        </div>
      </div>
    </AmbientBackground>
  );
}
