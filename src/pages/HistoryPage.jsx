import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import useFeedSentinel from "../hooks/useFeedSentinel";
import { DURATION, EASE_IN, EASE_OUT, PRESS_SCALE } from "../constants/motion";
import { useNavigate } from "react-router-dom";
import { Clock, X, Check, Trash2 } from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import EmptyState from "../components/EmptyState";
import { useAppAuth } from "../context/auth";
import { useToast } from "../components/Toast.jsx";
import { useConfirmDialog } from "../components/ConfirmDialog.jsx";
import HomeCard from "../components/home/HomeCard";
import AmbientBackground from "../components/AmbientBackground";
import SearchField from "../components/browse/SearchField";
import PillAction from "../components/browse/PillAction";
import { progressPct } from "../utils/resumeProgress";
import ErrorBoundary from "../components/ErrorBoundary";
import ContentPageHeader from "../components/ContentPageHeader";
import SEO from "../components/SEO";
import { ROUTES } from "../constants/routes";

/* Calendar-day bucket for a history row, in the VIEWER's local time.
   The old code measured a rolling 24h window (`(Date.now() - lastWatched) /
   86_400_000`), so 11pm last night and 1am this morning both read "Today", and
   a legacy string/absent timestamp produced a NaN that matched NO bucket — the
   row silently vanished. This clamps an unparseable value to "Earlier" and
   buckets by local midnight, so a day boundary is a real day boundary. */
function historyBucket(lastWatched, now = Date.now()) {
  const ts = typeof lastWatched === "number" ? lastWatched : Number(lastWatched);
  if (!Number.isFinite(ts) || ts <= 0) return "Earlier";
  const at = new Date(ts);
  const today = new Date(now);
  const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  // Math.round keeps DST-shortened/longthened days from drifting a bucket.
  const diffDays = Math.round((startOfDay(today) - startOfDay(at)) / (1000 * 60 * 60 * 24));
  if (diffDays <= 0) return "Today";
  if (diffDays === 1) return "Yesterday";
  return "Earlier";
}

export default function HistoryPage() {
  const navigate = useNavigate();
  const shouldReduceMotion = useReducedMotion();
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

  // Reset the window for a NEW search; when the list merely changes length
  // (a delete or a failed-view reorder) only clamp, so removing one row never
  // snaps the rows already on screen back to 20.
  //
  // A selection is a statement about the rows ON SCREEN, so it goes when the
  // search changes. It used to survive: select 5 rows, type a new search, and
  // the grid showed nothing selected while the bar still said "5 selected" —
  // and Delete then removed 5 rows that were no longer visible. (Mirrors
  // WatchlistPage.)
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
      const bucket = historyBucket(item.lastWatched);
      groups[bucket].push(item);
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

  // "Select all visible" must mean exactly that: only the window on screen,
  // not every filtered row across pagination. The larger scope made a
  // destructive delete reach off-screen titles the label never mentioned.
  // (Mirrors WatchlistPage.)
  const allVisibleSelected =
    visibleResults.length > 0 && visibleResults.every((m) => selectedIds.has(m.id));

  const handleSelectAll = () => {
    if (allVisibleSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(visibleResults.map((m) => m.id)));
    }
  };

  const handleBatchDelete = () => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;
    // Gated: a refusal opens sign-in instead, so check the result before claiming
    // anything was removed (and before leaving select mode for nothing).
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

  return (
    <div className="main-content content-page content-page--library">
      <SEO
        title="Watch History"
        description="Every title you've watched, ready to resume."
        noindex
      />
      <AmbientBackground
        src={
          continueWatching[0]?.backdropUrl ||
          continueWatching[0]?.posterUrl ||
          continueWatching[0]?.poster
        }
      />
      <ConfirmDialogRenderer />
      <div className="content-page__inner">
        <ContentPageHeader
          backTo={ROUTES.HOME}
          backLabel="Home"
          eyebrow="Your activity"
          title="Watch History"
          description="Pick up where you left off, without hunting for it."
          count={continueWatching.length}
          actions={continueWatching.length > 0 && (
            <div>
              <PillAction
                active={isSelectMode}
                onClick={() => {
                  setIsSelectMode((v) => !v);
                  setSelectedIds(new Set());
                }}
              >
                {isSelectMode ? "Cancel" : "Select"}
              </PillAction>
              <button
                type="button"
                className="page-danger-action"
                onClick={clearHistory}
              >
                Clear All
              </button>
            </div>
          )}
        />

        {continueWatching.length > 0 && (
          <div>
            <SearchField
              value={searchQuery}
              onChange={setSearchQuery}
              placeholder="Search watch history…"
            />
          </div>
        )}

        {continueWatching.length === 0 ? (
          <EmptyState
            icon={
              <div


              >
                <Clock size={36} strokeWidth={1.5} color="#52525b" />
              </div>
            }
            title="No watch history yet"
            description="Titles you watch will automatically appear here so you can pick up right where you left off."
            actions={
              <button
                onClick={() => navigate(ROUTES.HOME)}
                className="btn btn-primary"


              >
                Discover Content
              </button>
            }
          />
        ) : filteredHistory.length === 0 ? (
          <EmptyState icon="search" title={`No titles match "${searchQuery}".`} compact />
        ) : (
          <ErrorBoundary>
          <div className="history-groups">
            {["Today", "Yesterday", "Earlier"].map((group) => {
              const groupItems = groupedHistory[group];

              if (groupItems.length === 0) return null;

              return (
                <motion.section
                  key={group}
                  className="history-group home-rails-section content-grid-section"
                  initial={shouldReduceMotion ? false : { opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={shouldReduceMotion ? { duration: 0 } : { duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
                  aria-labelledby={`history-group-${group.toLowerCase()}`}
                >
                  <div className="sh-head">
                    <h2 id={`history-group-${group.toLowerCase()}`} className="history-group__title">{group}</h2>
                  </div>
                  <div className="gr">
                    {groupItems.map((movie, idx) => {
                      const isSelected = selectedIds.has(movie.id);
                      return (
                        <div
                          key={movie.id}
                          className={`wl-card-wrap${isSelectMode ? " is-selecting" : ""}${
                            isSelected ? " is-selected" : ""
                          }`}

                        >
                          <HomeCard
                            movie={movie}
                            index={idx % 20}
                            eager={idx < 12}
                            showProgress={true}
                            progressValue={progressPct(movie)}
                            detailToken={`history:${group}:${idx}:${movie.id}`}
                            hideActions={isSelectMode}
                            onCardClick={
                              isSelectMode ? () => toggleSelectCard(movie.id) : undefined
                            }
                          />
                          {isSelectMode ? (
                            <button
                              type="button"
                              className={`wl-select-check${isSelected ? " is-checked" : ""}`}
                              aria-label={`${isSelected ? "Deselect" : "Select"} ${movie.title}`}
                              aria-pressed={isSelected}
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleSelectCard(movie.id);
                              }}
                            >
                              {isSelected && <Check size={14} color="#fff" strokeWidth={3} />}
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={(e) => handleRemove(e, movie)}
                              className="card-remove-button wl-card-action"
                              title="Remove from History"
                              aria-label={`Remove ${movie.title} from history`}
                            >
                              <X size={14} />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </motion.section>
              );
            })}
          </div>
          <div ref={historyEndRef} className="h-px" aria-hidden="true" />
          </ErrorBoundary>
        )}

        {/* Floating Bulk Action Bar */}
        <>
          {isSelectMode && (
            <div
              className="wl-select-bar glass"




            >
              <span className="wl-select-bar__count" role="status" aria-live="polite" aria-atomic="true">
                {selectedIds.size} selected
              </span>
              <button
                type="button"
                onClick={handleSelectAll}
                className="wl-select-bar__btn"
              >
                {allVisibleSelected ? "Deselect All" : "Select All"}
              </button>
              <button
                type="button"
                disabled={selectedIds.size === 0}
                onClick={handleBatchDelete}
                className={`wl-select-bar__delete${selectedIds.size > 0 ? " is-armed" : ""}`}
              >
                <Trash2 size={13} />
                Delete ({selectedIds.size})
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsSelectMode(false);
                  setSelectedIds(new Set());
                }}
                className="wl-select-bar__done"
              >
                Done
              </button>
            </div>
          )}
        </>
      </div>
    </div>
  );
}
