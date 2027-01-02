import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { Check, Clock, Search, Trash2, X } from "lucide-react";
import useFeedSentinel from "../hooks/useFeedSentinel";
import { useAppAuth } from "../context/auth";
import { useToast } from "../components/Toast.jsx";
import { useConfirmDialog } from "../components/ConfirmDialog.jsx";
import { progressPct } from "../utils/resumeProgress";
import ErrorBoundary from "../components/ErrorBoundary";
import SEO from "../components/SEO";
import { ROUTES, buildTitleHref } from "../constants/routes";
import { Button, MediaCard, PageBanner } from "../ui";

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
        compact
        eyebrow="Your Activity"
        title="Watch History"
        subtitle="Pick up right where you left off across movies and series."
        backdropUrl={bannerBackdrop}
        meta={
          <>
            <span className="st-badge">{continueWatching.length} Titles</span>
            {continueWatching.length > 0 && (
              <>
                <Button
                  variant={isSelectMode ? "primary" : "ghost"}
                  onClick={() => {
                    setIsSelectMode((v) => !v);
                    setSelectedIds(new Set());
                  }}
                >
                  {isSelectMode ? "Cancel" : "Select"}
                </Button>
                <Button variant="ghost" onClick={clearHistory}>
                  <Trash2 size={14} /> Clear All
                </Button>
              </>
            )}
          </>
        }
      />

      <div className="st-page-body">

      {continueWatching.length > 0 && (
        <div className="st-history-toolbar">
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
          </div>
        </div>
      )}

      {continueWatching.length === 0 ? (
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
        </div>
      ) : (
        <ErrorBoundary>
          {["Today", "Yesterday", "Earlier"].map((group) => {
            const groupItems = groupedHistory[group];
            if (groupItems.length === 0) return null;

            return (
              <section
                key={group}
                className="st-history-group"
                aria-labelledby={`history-group-${group.toLowerCase()}`}
              >
                <h2
                  id={`history-group-${group.toLowerCase()}`}
                  className="st-history-group-title"
                >
                  {group}
                </h2>
                <div className="st-history-grid">
                  {groupItems.map((movie, idx) => {
                    const isSelected = selectedIds.has(movie.id);
                    const pct = progressPct(movie);
                    return (
                      <div
                        key={movie.id}
                        className={`st-history-card-wrap${isSelected ? " is-selected" : ""}`}
                      >
                        <MediaCard
                          item={movie}
                          index={idx}
                          onSelect={() => {
                            if (isSelectMode) toggleSelectCard(movie.id);
                            else navigate(buildTitleHref(movie));
                          }}
                        />
                        {pct > 0 && (
                          <div className="st-history-progress" aria-label={`${pct}% watched`}>
                            <div
                              className="st-history-progress-fill"
                              style={{ width: `${Math.min(100, pct)}%` }}
                            />
                          </div>
                        )}
                        {isSelectMode ? (
                          <button
                            type="button"
                            className={`st-history-check${isSelected ? " is-checked" : ""}`}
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
              </section>
            );
          })}
          <div ref={historyEndRef} style={{ height: 1 }} aria-hidden="true" />
        </ErrorBoundary>
      )}

      {isSelectMode && (
        <div className="st-bulk-bar">
          <span
            style={{ fontSize: 13, fontWeight: 600, paddingInline: 6 }}
            role="status"
            aria-live="polite"
          >
            {selectedIds.size} selected
          </span>
          <Button variant="ghost" onClick={handleSelectAll}>
            {allVisibleSelected ? "Deselect All" : "Select All"}
          </Button>
          <Button
            variant="primary"
            disabled={selectedIds.size === 0}
            onClick={handleBatchDelete}
          >
            <Trash2 size={13} /> Delete ({selectedIds.size})
          </Button>
          <Button
            variant="ghost"
            onClick={() => {
              setIsSelectMode(false);
              setSelectedIds(new Set());
            }}
          >
            Done
          </Button>
        </div>
      )}
      </div>
    </div>
  );
}
