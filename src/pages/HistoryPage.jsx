import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Check, CheckSquare, Clock, Play, Search, Trash2, X } from "lucide-react";
import useFeedSentinel from "../hooks/useFeedSentinel";
import { useAppAuth } from "../context/auth";
import { useToast } from "../components/Toast.jsx";
import { useConfirmDialog } from "../components/ConfirmDialog.jsx";
import { progressPct } from "../utils/resumeProgress";
import ErrorBoundary from "../components/ErrorBoundary";
import SEO from "../components/SEO";
import { ROUTES, buildTitleHref } from "../constants/routes";
import {
  EASE_EDITORIAL,
  fadeUpItem,
  staggerFast,
} from "../design-system/motion";
import { Button, PageBanner } from "../ui";

function historyBucket(lastWatched, now = Date.now()) {
  const ts = typeof lastWatched === "number" ? lastWatched : Number(lastWatched);
  if (!Number.isFinite(ts) || ts <= 0) return "Earlier";
  const at = new Date(ts);
  const today = new Date(now);
  const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diffDays = Math.round((startOfDay(today) - startOfDay(at)) / (1000 * 60 * 60 * 24));
  if (diffDays <= 0) return "Today";
  if (diffDays === 1) return "Yesterday";
  return "Earlier";
}

export default function HistoryPage() {
  const navigate = useNavigate();
  const {
    continueWatching,
    removeFromContinueWatching,
    removeBatchFromContinueWatching,
    clearContinueWatching,
  } = useAppAuth();
  const { toast } = useToast();
  const { confirmDialog, ConfirmDialogRenderer } = useConfirmDialog();

  const [searchQuery, setSearchQuery] = useState("");
  const [isSelectMode, setIsSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState(() => new Set());
  const [visibleCount, setVisibleCount] = useState(20);

  const filteredHistory = useMemo(() => {
    let list = continueWatching || [];
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter((m) => m.title?.toLowerCase().includes(q));
    }
    return list;
  }, [continueWatching, searchQuery]);

  const bucketStats = useMemo(() => {
    const counts = { Today: 0, Yesterday: 0, Earlier: 0 };
    for (const item of continueWatching || []) {
      counts[historyBucket(item.lastWatched)] += 1;
    }
    return counts;
  }, [continueWatching]);

  useEffect(() => {
    setVisibleCount(20);
    setSelectedIds(new Set());
  }, [searchQuery]);

  useEffect(() => {
    setVisibleCount((c) => Math.min(c, filteredHistory.length));
  }, [filteredHistory.length]);

  const historyEndRef = useRef(null);
  const growHistory = useCallback(() => {
    setVisibleCount((prev) => Math.min(prev + 20, filteredHistory.length));
  }, [filteredHistory.length]);
  useFeedSentinel({
    endRef: historyEndRef,
    hasMore: visibleCount < filteredHistory.length,
    grow: growHistory,
  });

  const visibleResults = useMemo(
    () => filteredHistory.slice(0, visibleCount),
    [filteredHistory, visibleCount],
  );

  const groupedHistory = useMemo(() => {
    const groups = { Today: [], Yesterday: [], Earlier: [] };
    for (const item of visibleResults) {
      groups[historyBucket(item.lastWatched)].push(item);
    }
    return groups;
  }, [visibleResults]);

  const clearHistory = async () => {
    const confirmed = await confirmDialog({
      title: "Clear Watch History?",
      message:
        "This will permanently remove all titles from your watch history. This action cannot be undone.",
      confirmLabel: "Clear All",
      cancelLabel: "Keep History",
    });
    if (!confirmed) return;

    if (clearContinueWatching() === false) return;
    toast({
      title: "History Cleared",
      message: "Your watch history has been removed.",
      type: "info",
    });
  };

  const handleRemove = (e, movie) => {
    e.preventDefault();
    e.stopPropagation();
    if (removeFromContinueWatching(movie.id) === false) return;
    toast({
      title: "Removed",
      message: `"${movie.title}" removed from history.`,
      type: "info",
      duration: 2500,
    });
  };

  const toggleSelectCard = (id) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const allVisibleSelected =
    visibleResults.length > 0 && visibleResults.every((m) => selectedIds.has(m.id));

  const handleSelectAll = () => {
    if (allVisibleSelected) setSelectedIds(new Set());
    else setSelectedIds(new Set(visibleResults.map((m) => m.id)));
  };

  const handleBatchDelete = () => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;
    let removed = true;
    if (removeBatchFromContinueWatching) {
      removed = removeBatchFromContinueWatching(ids) !== false;
    } else {
      removed = ids.every((id) => removeFromContinueWatching(id) !== false);
    }
    if (!removed) return;
    toast({
      title: "Items Removed",
      message: `Removed ${ids.length} item${ids.length > 1 ? "s" : ""} from watch history.`,
      type: "info",
      duration: 2500,
    });
    setSelectedIds(new Set());
    setIsSelectMode(false);
  };

  const bannerBackdrop =
    (continueWatching || []).find((m) => m?.backdropUrl)?.backdropUrl || "";

  return (
    <div className="st-page-with-banner">
      <SEO
        title="Watch History"
        description="Every title you've watched, ready to resume."
        noindex
      />
      <ConfirmDialogRenderer />

      <PageBanner
        eyebrow="Your Activity"
        title="Watch History"
        subtitle="A timeline of every film and series you have watched, ready to resume at the exact frame."
        backdropUrl={bannerBackdrop}
        meta={
          <div className="st-wl-stats">
            <div className="st-wl-stat-card">
              <span className="st-wl-stat-num st-mono">{(continueWatching || []).length}</span>
              <span className="st-wl-stat-lbl">Total</span>
            </div>
            <div className="st-wl-stat-card">
              <span className="st-wl-stat-num st-mono">{bucketStats.Today}</span>
              <span className="st-wl-stat-lbl">Today</span>
            </div>
            <div className="st-wl-stat-card">
              <span className="st-wl-stat-num st-mono">{bucketStats.Yesterday}</span>
              <span className="st-wl-stat-lbl">Yesterday</span>
            </div>
          </div>
        }
      >
        {(continueWatching || []).length > 0 && (
          <div className="st-hist-banner-bar">
            <div className="st-history-search">
              <Search size={15} className="st-history-search-icon" aria-hidden="true" />
              <input
                type="search"
                className="st-history-input"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search watch history…"
                aria-label="Search watch history"
              />
              {searchQuery && (
                <button
                  type="button"
                  className="st-hist-clear-q"
                  aria-label="Clear search"
                  onClick={() => setSearchQuery("")}
                >
                  <X size={13} />
                </button>
              )}
            </div>
            <div className="st-hist-banner-actions">
              <Button
                variant={isSelectMode ? "primary" : "ghost"}
                size="sm"
                onClick={() => {
                  setIsSelectMode((v) => !v);
                  setSelectedIds(new Set());
                }}
              >
                <CheckSquare size={14} />
                {isSelectMode ? "Cancel" : "Select"}
              </Button>
              <Button variant="ghost" size="sm" onClick={clearHistory}>
                <Trash2 size={14} /> Clear All
              </Button>
            </div>
          </div>
        )}
      </PageBanner>

      <div className="st-page-body">
        {(continueWatching || []).length === 0 ? (
          <div className="st-empty-state">
            <Clock size={36} strokeWidth={1.5} style={{ color: "var(--st-ink-muted)" }} />
            <h3>No watch history yet</h3>
            <p>Titles you watch will automatically appear here so you can resume anytime.</p>
            <Button variant="primary" onClick={() => navigate(ROUTES.HOME)}>
              Discover Content
            </Button>
          </div>
        ) : filteredHistory.length === 0 ? (
          <div className="st-empty-state">
            <Search size={32} strokeWidth={1.5} style={{ color: "var(--st-ink-muted)" }} />
            <h3>No titles match &ldquo;{searchQuery}&rdquo;</h3>
            <p>Try a different title or clear the filter.</p>
            <Button variant="ghost" onClick={() => setSearchQuery("")}>
              Clear search
            </Button>
          </div>
        ) : (
          <ErrorBoundary>
            {["Today", "Yesterday", "Earlier"].map((group, groupIdx) => {
              const groupItems = groupedHistory[group];
              if (groupItems.length === 0) return null;

              return (
                <section
                  key={group}
                  className="st-history-group"
                  aria-labelledby={`history-group-${group.toLowerCase()}`}
                >
                  <div className="st-hist-group-head">
                    <span className="st-hist-group-idx st-mono">
                      {String(groupIdx + 1).padStart(2, "0")}
                    </span>
                    <h2
                      id={`history-group-${group.toLowerCase()}`}
                      className="st-history-group-title"
                    >
                      {group}
                    </h2>
                    <span className="st-hist-group-rule" aria-hidden="true" />
                    <span className="st-mono st-hist-group-count">
                      {groupItems.length} {groupItems.length === 1 ? "title" : "titles"}
                    </span>
                  </div>

                  <motion.div
                    className="st-hist-ledger"
                    variants={staggerFast}
                    initial="hidden"
                    animate="show"
                  >
                    {groupItems.map((movie) => {
                      const isSelected = selectedIds.has(movie.id);
                      const pct = progressPct(movie);
                      const thumb = movie.backdropUrl || movie.posterUrl || "";
                      const isSeries = Boolean(movie.isSeries || movie.mediaType === "tv");
                      const epLabel =
                        movie.season && movie.episode
                          ? `S${String(movie.season).padStart(2, "0")}E${String(movie.episode).padStart(2, "0")}`
                          : null;
                      return (
                        <motion.article
                          key={movie.id}
                          variants={fadeUpItem}
                          className={`st-hist-row${isSelected ? " is-selected" : ""}`}
                          role="button"
                          tabIndex={0}
                          aria-label={movie.title}
                          onClick={() => {
                            if (isSelectMode) toggleSelectCard(movie.id);
                            else navigate(buildTitleHref(movie));
                          }}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              if (isSelectMode) toggleSelectCard(movie.id);
                              else navigate(buildTitleHref(movie));
                            }
                          }}
                        >
                          <div className="st-hist-thumb" aria-hidden="true">
                            {thumb && <img src={thumb} alt="" loading="lazy" />}
                            {pct > 0 && (
                              <div className="st-hist-thumb-bar">
                                <span style={{ width: `${Math.min(100, pct)}%` }} />
                              </div>
                            )}
                          </div>

                          <div className="st-hist-body">
                            <h3 className="st-hist-title">{movie.title}</h3>
                            <div className="st-hist-meta st-mono">
                              <span>{isSeries ? "Series" : "Film"}</span>
                              {epLabel && <span className="st-hist-ep-pill">{epLabel}</span>}
                              {pct > 0 && <span>{pct}% watched</span>}
                            </div>
                          </div>

                          <div className="st-hist-actions">
                            {!isSelectMode && (
                              <button
                                type="button"
                                className="st-hist-resume-btn"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  navigate(buildTitleHref(movie));
                                }}
                              >
                                <Play size={11} fill="currentColor" strokeWidth={0} aria-hidden="true" />
                                Resume
                              </button>
                            )}
                            {isSelectMode ? (
                              <button
                                type="button"
                                className={`st-history-check${isSelected ? " is-checked" : ""}`}
                                style={{ position: "static" }}
                                aria-label={`${isSelected ? "Deselect" : "Select"} ${movie.title}`}
                                aria-pressed={isSelected}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  toggleSelectCard(movie.id);
                                }}
                              >
                                {isSelected && <Check size={14} strokeWidth={3} />}
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={(e) => handleRemove(e, movie)}
                                className="st-history-remove"
                                style={{ position: "static", opacity: 1 }}
                                title="Remove from History"
                                aria-label={`Remove ${movie.title} from history`}
                              >
                                <X size={14} />
                              </button>
                            )}
                          </div>
                        </motion.article>
                      );
                    })}
                  </motion.div>
                </section>
              );
            })}
            <div ref={historyEndRef} style={{ height: 1 }} aria-hidden="true" />
          </ErrorBoundary>
        )}

        <AnimatePresence>
          {isSelectMode && (
            <motion.div
              className="st-bulk-bar"
              initial={{ opacity: 0, y: 20, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 16, scale: 0.96 }}
              transition={{ duration: 0.22, ease: EASE_EDITORIAL }}
            >
              <span
                className="st-mono"
                style={{ fontSize: 12.5, fontWeight: 600, paddingInline: 8 }}
                role="status"
                aria-live="polite"
              >
                {selectedIds.size} selected
              </span>
              <Button variant="ghost" size="sm" onClick={handleSelectAll}>
                {allVisibleSelected ? "Deselect All" : "Select All"}
              </Button>
              <Button
                variant="primary"
                size="sm"
                disabled={selectedIds.size === 0}
                onClick={handleBatchDelete}
              >
                <Trash2 size={13} /> Delete ({selectedIds.size})
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setIsSelectMode(false);
                  setSelectedIds(new Set());
                }}
              >
                Done
              </Button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}