import { useState, useMemo, useEffect, useCallback, useRef } from "react";
import useFeedSentinel from "../hooks/useFeedSentinel";
import { DURATION, EASE_OUT, PRESS_SCALE } from "../constants/motion";
import { useNavigate, Link } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import {
  Bookmark,
  X,
  Check,
  Trash2,
  FolderOpen,
  FolderPlus,
  Pencil,
  Plus,
  ChevronLeft,
  Dices,
  Globe,
  Link2,
  Lock,
  Compass,
} from "lucide-react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { useAppAuth } from "../context/auth";
import { useI18n } from "../i18n";
import { useToast } from "../components/Toast.jsx";
import { useConfirmDialog } from "../components/ConfirmDialog.jsx";
import HomeCard from "../components/home/HomeCard";
import HomeRail from "../components/home/HomeRail";
import BrowseBanner from "../components/browse/BrowseBanner";
import AmbientBackground from "../components/AmbientBackground";
import EmptyState from "../components/EmptyState";
import SEO from "../components/SEO";
import ErrorBoundary from "../components/ErrorBoundary";
import CollectionPickerDialog from "../components/CollectionPickerDialog";
import { CdnImageAdapter } from "../api/cdnImageAdapter";
import FilterPill from "../components/browse/FilterPill";
import MenuItem from "../components/browse/MenuItem";
import SearchField from "../components/browse/SearchField";
import PillAction, { ACCENT_PILL, GHOST_PILL } from "../components/browse/PillAction";
import CollectionNameDialog from "../components/overlays/CollectionNameDialog";
import AddTitlesDialog from "../components/overlays/AddTitlesDialog";
import useDetailView from "../hooks/useDetailView";
import { liveCollectionCount } from "../hooks/useUserData";
import { copyTextToClipboard } from "../utils/clipboard";
import { StreamlyLoader } from "../components/StreamlyLoader";


/* ── Collection folder card: 2×2 cover collage mining the saved list ────── */
function CollectionCard({
  collection,
  items,
  index = 0,
  onOpen,
  onRename,
  onDelete,
  onToggleVisibility,
  onCopyLink,
}) {
  const { t } = useI18n();
  // Only ids that still resolve to a live My List entry count: a removed title
  // tombstones my_list but leaves its id behind in every collection.
  const liveCount = liveCollectionCount(collection, items);
  const hasItems = liveCount > 0;
  const posters = (collection.itemIds || [])
    .map((id) => items.find((m) => m.id === id))
    .filter(Boolean)
    .slice(0, 4);

  return (
    <div
      className="collection-card"
      role="button"
      tabIndex={0}
      style={{ "--i": Math.min(index, 5) }}
      aria-label={`Open collection ${collection.name}`}
      onClick={() => onOpen(collection)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onOpen(collection);
        }
      }}
    >
      <div className="collection-card__collage">
        {hasItems && posters.length > 0 ? (
          <div className="collection-card__collage-grid">
            {[0, 1, 2, 3].map((slot) => {
              const poster = posters[slot];
              return poster?.posterUrl || poster?.backdropUrl ? (
                <img
                  key={slot}
                  className="collection-card__poster"
                  src={CdnImageAdapter.getUrl(
                    poster?.posterUrl || poster?.backdropUrl,
                    "w185",
                  )}
                  alt=""
                  loading="lazy"
                />
              ) : (
                <div key={slot} className="collection-card__poster collection-card__poster--empty" />
              );
            })}
          </div>
        ) : (
          <div className="collection-card__empty">
            <FolderOpen size={40} strokeWidth={1.4} />
          </div>
        )}
        <div className="collection-card__shade" />
      </div>

      <div className="collection-card__meta">
        <div className="collection-card__name-row">
          <span className="collection-card__name">{collection.name}</span>
          <span
            className={
              collection.visibility === "public"
                ? "collection-card__vis collection-card__vis--public"
                : "collection-card__vis"
            }
            title={
              collection.visibility === "public"
                ? t("collections.visibilityHintPublic")
                : t("collections.visibilityHintPrivate")
            }
          >
            {collection.visibility === "public" ? (
              <Globe size={12} />
            ) : (
              <Lock size={12} />
            )}
            {collection.visibility === "public"
              ? t("collections.visibilityPublic")
              : t("collections.visibilityPrivate")}
          </span>
          <span className="collection-card__count">
            {liveCount} {liveCount === 1 ? "title" : "titles"}
          </span>
        </div>
        <div className="collection-card__actions">
          <button
            type="button"
            className="collection-card__action"
            aria-label={`Rename collection ${collection.name}`}
            onClick={(e) => {
              e.stopPropagation();
              onRename(collection);
            }}
          >
            <Pencil size={14} />
          </button>
          {/* Only a PUBLIC collection has a link worth copying — offering the
              button on a private one would promise a share that cannot work. */}
          {collection.visibility === "public" && collection.publicId && (
            <button
              type="button"
              className="collection-card__action"
              aria-label={`${t("collections.copyPublicLink")} — ${collection.name}`}
              title={t("collections.copyPublicLink")}
              onClick={(e) => {
                e.stopPropagation();
                onCopyLink?.(collection);
              }}
            >
              <Link2 size={14} />
            </button>
          )}
          <button
            type="button"
            className="collection-card__action"
            aria-label={`Toggle ${collection.name} visibility`}
            title={
              collection.visibility === "public"
                ? t("collections.visibilityHintPublic")
                : t("collections.visibilityHintPrivate")
            }
            onClick={(e) => {
              e.stopPropagation();
              onToggleVisibility(collection);
            }}
          >
            {collection.visibility === "public" ? (
              <Globe size={15} />
            ) : (
              <Lock size={15} />
            )}
          </button>
          <button
            type="button"
            className="collection-card__action collection-card__action--danger"
            aria-label={`Delete collection ${collection.name}`}
            onClick={(e) => {
              e.stopPropagation();
              onDelete(collection);
            }}
          >
            <Trash2 size={14} />
          </button>
        </div>
      </div>
    </div>
  );
}

/* ── My List — Streamly 2.0 surface matching Home & streamly_2.0.html ──── */
export default function WatchlistPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const reduceMotion = useReducedMotion();
  const { t } = useI18n();
  const { openDetails, modalHost } = useDetailView();
  const {
    myList,
    removeBatchFromMyList,
    toggleMyList,
    collections,
    publicCollections,
    createCollection,
    createCollectionWithItems,
    renameCollection,
    deleteCollection,
    addToCollection,
    removeFromCollection,
    removeBatchFromCollection,
    toggleInCollection,
    setCollectionVisibility,
  } = useAppAuth();
  const { toast } = useToast();
  const { confirmDialog, ConfirmDialogRenderer } = useConfirmDialog();

  const [filterType, setFilterType] = useState("All");
  const [sortBy, setSortBy] = useState("Date Added");
  const [searchQuery, setSearchQuery] = useState("");
  const [isSelectMode, setIsSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState(() => new Set());
  const [randomPicking, setRandomPicking] = useState(false);
  const randomTimerRef = useRef(null);
  useEffect(() => () => clearTimeout(randomTimerRef.current), []);

  /* Collection view state */
  const [activeCollectionId, setActiveCollectionId] = useState(null);
  const [nameDialog, setNameDialog] = useState(null); // { mode, collection } | null
  const [addTitlesOpen, setAddTitlesOpen] = useState(false);
  const [pickerMovie, setPickerMovie] = useState(null);

  const activeCollection = useMemo(
    () => collections.find((c) => c.id === activeCollectionId) || null,
    [collections, activeCollectionId],
  );

  const activeLiveCount = useMemo(
    () => (activeCollection ? liveCollectionCount(activeCollection, myList) : 0),
    [activeCollection, myList],
  );

  const collectionForTitle = useMemo(() => {
    const map = new Map();
    for (const col of collections) {
      for (const id of col.itemIds || []) map.set(id, col.id);
    }
    return map;
  }, [collections]);

  const collectionItems = useMemo(() => {
    if (!activeCollection) return [];
    const ids = new Set(activeCollection.itemIds || []);
    return myList.filter((m) => ids.has(m.id));
  }, [activeCollection, myList]);

  /* ── "Best Collections" — public lists ranked by live size ───────────── */
  const bestCollections = useMemo(
    () =>
      (publicCollections || [])
        .filter((c) => c.publicId && liveCollectionCount(c, myList) > 0)
        .sort((a, b) => {
          const sizeDiff = liveCollectionCount(b, myList) - liveCollectionCount(a, myList);
          if (sizeDiff !== 0) return sizeDiff;
          return (b.updatedAt || 0) - (a.updatedAt || 0);
        })
        .slice(0, 6),
    [publicCollections, myList],
  );

  const copyPublicLink = useCallback(
    async (collection) => {
      const failed = () =>
        toast({
          title: t("collections.publicLinkCopyFailed"),
          message: t("collections.visibilityHintPublic"),
          type: "error",
          duration: 6000,
        });

      if (!collection?.publicId) {
        failed();
        return;
      }
      const origin = typeof window !== "undefined" ? window.location.origin : "";
      const url = `${origin}/collections/${collection.publicId}`;
      const ok = await copyTextToClipboard(url, `collection:${collection.publicId}`);
      if (!ok) {
        failed();
        return;
      }
      toast({
        title: t("collections.publicLinkCopied"),
        message: url,
        type: "success",
        duration: 4000,
      });
    },
    [t, toast],
  );

  const handleToggleVisibility = useCallback(
    (c) => {
      const nextVisibility = c.visibility === "public" ? "private" : "public";
      if (setCollectionVisibility(c.id, nextVisibility) === false) return;
      toast({
        title:
          nextVisibility === "public"
            ? t("collections.visibilityPublic")
            : t("collections.visibilityPrivate"),
        message:
          nextVisibility === "public"
            ? t("collections.publishSuccess")
            : "It is now private to you.",
        type: "success",
        duration: 4000,
      });
    },
    [setCollectionVisibility, toast, t],
  );

  const filteredAndSortedList = useMemo(() => {
    let list = [...(activeCollection ? collectionItems : myList || [])];

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter((m) => m.title?.toLowerCase().includes(q));
    }

    if (filterType === "Movies") list = list.filter((m) => !m.isSeries);
    else if (filterType === "TV Shows") list = list.filter((m) => m.isSeries);

    if (sortBy === "Title A–Z") {
      list.sort((a, b) => a.title.localeCompare(b.title));
    } else if (sortBy === "Rating") {
      list.sort((a, b) => (b.imdbRating || 0) - (a.imdbRating || 0));
    }
    if (sortBy === "Date Added") {
      list.reverse();
    }
    return list;
  }, [myList, activeCollection, collectionItems, filterType, sortBy, searchQuery]);

  const [visibleCount, setVisibleCount] = useState(20);

  useEffect(() => {
    setVisibleCount(20);
    setSelectedIds(new Set());
    window.scrollTo({ top: 0, behavior: "auto" });
  }, [filterType, sortBy, searchQuery, activeCollectionId]);

  const listEndRef = useRef(null);
  const growWatchlist = useCallback(() => {
    setVisibleCount((prev) => Math.min(prev + 20, filteredAndSortedList.length));
  }, [filteredAndSortedList.length]);
  useFeedSentinel({
    endRef: listEndRef,
    hasMore: visibleCount < filteredAndSortedList.length,
    grow: growWatchlist,
  });

  const visibleResults = filteredAndSortedList.slice(0, visibleCount);
  const inCollectionView = Boolean(activeCollection);

  /* 2.0 Hero pool from the user's saved titles (mirrors streamly_2.0.html:733). */
  const listHeroPool = useMemo(
    () => (myList || []).filter((m) => m && (m.backdropUrl || m.posterUrl)).slice(0, 5),
    [myList],
  );

  /* Cached popular picks when My List is empty (mirrors streamly_2.0.html:553, zero network cost). */
  const popularPicks = useMemo(() => {
    if (myList.length > 0) return [];
    const cached = queryClient.getQueryData(["featuredMovies"]);
    return Array.isArray(cached) ? cached.filter(Boolean).slice(0, 12) : [];
  }, [myList.length, queryClient]);

  const handleRandom = () => {
    if (randomPicking || filteredAndSortedList.length === 0) return;
    setRandomPicking(true);
    randomTimerRef.current = setTimeout(() => {
      const pick =
        filteredAndSortedList[Math.floor(Math.random() * filteredAndSortedList.length)];
      setRandomPicking(false);
      openDetails(pick, { forceModal: true });
    }, 620);
  };

  /* ── Collection actions ─────────────────────────────────────────────── */
  const handleCreate = (name) => {
    const id = createCollection(name);
    setNameDialog(null);
    if (id) {
      toast({
        title: "Collection Created",
        message: `"${name}" is ready for titles.`,
        type: "success",
        duration: 2500,
      });
      setActiveCollectionId(id);
    }
  };

  const confirmPickerCreate = (name, movieId, visibility) => {
    const id = createCollectionWithItems(name, [movieId], { visibility });
    if (id === false) return false;
    toast({
      title: "Collection Created",
      message: `"${name}" created with 1 title.`,
      type: "success",
      duration: 2500,
    });
    return id;
  };

  const handleRename = (name) => {
    if (!nameDialog?.collection) return;
    if (renameCollection(nameDialog.collection.id, name) === false) return;
    setNameDialog(null);
    toast({ title: "Collection Renamed", message: `Now "${name}".`, type: "info", duration: 2500 });
  };

  const confirmDelete = async (collection) => {
    const ok = await confirmDialog({
      title: "Delete Collection?",
      message: `"${collection.name}" will be removed. The titles stay in your My List.`,
      confirmLabel: "Delete Collection",
      cancelLabel: "Cancel",
    });
    if (!ok) return;
    if (deleteCollection(collection.id) === false) return;
    if (activeCollectionId === collection.id) setActiveCollectionId(null);
    toast({
      title: "Collection Deleted",
      message: `"${collection.name}" was removed.`,
      type: "info",
      duration: 2500,
    });
  };

  const confirmAdd = (ids) => {
    if (!activeCollection) return;
    if (addToCollection(activeCollection.id, ids) === false) return;
    setAddTitlesOpen(false);
    toast({
      title: "Added to Collection",
      message: `${ids.length} title${ids.length > 1 ? "s" : ""} added to "${activeCollection.name}".`,
      type: "success",
      duration: 2500,
    });
  };

  const handleRemoveFromCollection = (e, movie) => {
    if (!activeCollection) return;
    e.preventDefault();
    e.stopPropagation();
    if (removeFromCollection(activeCollection.id, movie.id) === false) return;
    toast({
      title: "Removed from Collection",
      message: `"${movie.title}" left "${activeCollection.name}".`,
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
    if (allVisibleSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(visibleResults.map((m) => m.id)));
    }
  };

  const handleBatchDelete = () => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;
    let removed = true;
    if (inCollectionView) {
      removed = removeBatchFromCollection(activeCollection.id, ids) !== false;
    } else if (removeBatchFromMyList) {
      removed = removeBatchFromMyList(ids) !== false;
    } else {
      removed = ids.every((id) => {
        const item = myList.find((m) => m.id === id);
        return !item || toggleMyList(item) !== false;
      });
    }
    if (!removed) return;
    toast({
      title: "Items Removed",
      message: inCollectionView
        ? `Removed ${ids.length} item${ids.length > 1 ? "s" : ""} from "${activeCollection.name}".`
        : `Removed ${ids.length} item${ids.length > 1 ? "s" : ""} from your list.`,
      type: "info",
      duration: 2500,
    });
    setSelectedIds(new Set());
    setIsSelectMode(false);
  };

  const assignedIds = useMemo(
    () => new Set(activeCollection?.itemIds || []),
    [activeCollection],
  );

  const hasItems = inCollectionView ? activeLiveCount > 0 : myList.length > 0;
  const hasMore = visibleCount < filteredAndSortedList.length;
  const showHero = !inCollectionView && listHeroPool.length > 0;

  const sortOptions = [
    { label: "Date Added", value: "Date Added" },
    { label: "A – Z", value: "Title A–Z" },
    { label: "Top Rated", value: "Rating" },
  ];

  return (
    <div style={{ position: "relative" }}>
      <SEO
        title="My List"
        description="Your saved movies and series, ready whenever you are."
        noindex
      />
      <AmbientBackground
        src={
          visibleResults[0]?.backdropUrl ||
          visibleResults[0]?.posterUrl ||
          myList[0]?.backdropUrl ||
          myList[0]?.posterUrl
        }
        fallback
      />

      <div
        className={`discovery-page watchlist-page${showHero ? " main-content--has-hero" : ""} relative z-10`}
      >
        {/* ── 2.0 Hero Banner when saved titles have artwork ──────────── */}
        {showHero && (
          <ErrorBoundary>
            <BrowseBanner pool={listHeroPool} loading={false} mediaType={null} scene="list" />
          </ErrorBoundary>
        )}

        {/* ── 2.0 Header & Glass Toolbar ──────────────────────────────── */}
        <header
          className={`wl-header${showHero ? " wl-header--after-hero" : " wl-header--standalone"}`}
        >
          {!showHero && <div className="wl-header__hbd" aria-hidden="true" />}

          <div className="discover-head wl-header__inner">
            <div className="discover-heading">
              {inCollectionView && (
                <motion.button
                  type="button"
                  whileTap={reduceMotion ? undefined : { scale: PRESS_SCALE.CONTROL }}
                  onClick={() => setActiveCollectionId(null)}
                  className="lk wl-back"
                >
                  <ChevronLeft size={17} aria-hidden="true" />
                  <span>All My List</span>
                </motion.button>
              )}
              <h1 className="discover-title ph">
                {inCollectionView ? activeCollection.name : "My List"}
              </h1>
              <p className="discover-subtitle pp">
                {inCollectionView
                  ? `${activeLiveCount} saved title${activeLiveCount === 1 ? "" : "s"} · curated by you.`
                  : `Keep the next great watch close at hand · ${myList.length} saved.`}
              </p>
            </div>

            {hasItems && (
              <div className="wl-controls">
                <div className="filter-bar">
                  <motion.button
                    type="button"
                    aria-label="Pick Random Title from List"
                    aria-busy={randomPicking || undefined}
                    disabled={filteredAndSortedList.length === 0}
                    whileTap={
                      filteredAndSortedList.length === 0 || reduceMotion
                        ? undefined
                        : { scale: PRESS_SCALE.CONTROL }
                    }
                    onClick={handleRandom}
                    className={`random-btn glass${randomPicking ? " is-rolling cursor-wait" : ""}`}
                  >
                    {randomPicking ? (
                      <StreamlyLoader size={16} label="" />
                    ) : (
                      <Dices size={16} className="icon" aria-hidden="true" />
                    )}
                    <span className="label">Random</span>
                  </motion.button>
                  <FilterPill label={filterType} active={filterType !== "All"}>
                    {({ close }) =>
                      ["All", "Movies", "TV Shows"].map((f, i) => (
                        <MenuItem
                          key={f}
                          index={i}
                          label={f}
                          selected={filterType === f}
                          onSelect={() => {
                            setFilterType(f);
                            close();
                          }}
                        />
                      ))
                    }
                  </FilterPill>
                  <FilterPill label={sortBy} active={sortBy !== "Date Added"}>
                    {({ close }) =>
                      sortOptions.map((opt, i) => (
                        <MenuItem
                          key={opt.value}
                          index={i}
                          label={opt.label}
                          selected={sortBy === opt.value}
                          onSelect={() => {
                            setSortBy(opt.value);
                            close();
                          }}
                        />
                      ))
                    }
                  </FilterPill>
                  {!inCollectionView && collections.length > 0 && (
                    <FilterPill label="Collection">
                      {({ close }) => (
                        <>
                          <MenuItem
                            index={0}
                            label="All"
                            selected={activeCollectionId === null}
                            onSelect={() => {
                              setActiveCollectionId(null);
                              close();
                            }}
                          />
                          {collections.map((c, i) => (
                            <MenuItem
                              key={c.id}
                              index={i + 1}
                              label={c.name}
                              selected={activeCollectionId === c.id}
                              onSelect={() => {
                                setActiveCollectionId(c.id);
                                close();
                              }}
                            />
                          ))}
                        </>
                      )}
                    </FilterPill>
                  )}
                  {isSelectMode && (
                    <PillAction
                      accent
                      active
                      onClick={handleSelectAll}
                      ariaLabel={allVisibleSelected ? "Deselect all" : "Select all visible"}
                    >
                      <Check size={15} />
                      {allVisibleSelected ? "Deselect All" : "Select All"}
                    </PillAction>
                  )}
                </div>

                <div className="filter-bar">
                  <SearchField
                    value={searchQuery}
                    onChange={setSearchQuery}
                    placeholder={inCollectionView ? "Search this collection…" : "Search your list…"}
                  />
                  {inCollectionView ? (
                    <PillAction
                      accent
                      onClick={() => setAddTitlesOpen(true)}
                      ariaLabel="Add titles to this collection"
                    >
                      <Plus size={15} /> Add Titles
                    </PillAction>
                  ) : (
                    <PillAction
                      accent
                      onClick={() => setNameDialog({ mode: "create", collection: null })}
                      ariaLabel="Create a new collection"
                    >
                      <FolderPlus size={15} /> New Collection
                    </PillAction>
                  )}
                  <PillAction
                    active={isSelectMode}
                    onClick={() => {
                      setIsSelectMode((v) => !v);
                      setSelectedIds(new Set());
                    }}
                    ariaLabel={isSelectMode ? "Cancel selection mode" : "Enter select mode"}
                  >
                    {isSelectMode ? "Cancel" : "Select"}
                  </PillAction>
                </div>
              </div>
            )}
          </div>
        </header>

        {/* ── Collections rails (main view) ────────────────────────────── */}
        {!inCollectionView && collections.length > 0 && (
          <section className="wl-section">
            <div className="sh-head wl-section__head">
              <div className="wl-section__title-group">
                <h2>Your Collections</h2>
                <span className="wl-count-pill">
                  <FolderOpen size={11} aria-hidden="true" />
                  {collections.length}
                </span>
              </div>
              <Link to="/explore/collections" className={GHOST_PILL}>
                <Compass size={15} />
                {t("collections.exploreCollections")}
              </Link>
            </div>
            <div className="collections-rail__grid wl-collections-grid">
              {collections.map((collection, idx) => (
                <CollectionCard
                  key={collection.id}
                  index={idx}
                  collection={collection}
                  items={myList}
                  onCopyLink={copyPublicLink}
                  onOpen={(c) => setActiveCollectionId(c.id)}
                  onRename={(c) => setNameDialog({ mode: "rename", collection: c })}
                  onDelete={(c) => confirmDelete(c)}
                  onToggleVisibility={handleToggleVisibility}
                />
              ))}
            </div>
          </section>
        )}

        {/* ── Best Collections rail — the public lists worth sharing ───── */}
        {!inCollectionView && bestCollections.length > 0 && (
          <section className="wl-section">
            <div className="sh-head wl-section__head">
              <div className="wl-section__title-group">
                <h2>{t("collections.bestCollectionsTitle")}</h2>
                <span className="wl-count-pill">
                  <Globe size={11} aria-hidden="true" />
                  {bestCollections.length}
                </span>
              </div>
              <Link to="/explore/collections" className={GHOST_PILL}>
                <Compass size={15} />
                {t("collections.exploreCollections")}
              </Link>
            </div>
            <p className="wl-section__hint">{t("collections.bestCollectionsHint")}</p>
            <div className="collections-rail__grid wl-collections-grid">
              {bestCollections.map((collection, idx) => (
                <CollectionCard
                  key={`best-${collection.id}`}
                  index={idx}
                  collection={collection}
                  items={myList}
                  onCopyLink={copyPublicLink}
                  onOpen={(c) => setActiveCollectionId(c.id)}
                  onRename={(c) => setNameDialog({ mode: "rename", collection: c })}
                  onDelete={(c) => confirmDelete(c)}
                  onToggleVisibility={handleToggleVisibility}
                />
              ))}
            </div>
          </section>
        )}

        {!inCollectionView && collections.length === 0 && myList.length > 0 && (
          <section className="wl-section wl-section--compact">
            <p className="collections-empty-hint">
              <FolderPlus size={16} /> Group your saved titles into named collections.
            </p>
          </section>
        )}

        {/* ── Canonical 2.0 Saved Titles Grid ──────────────────────────── */}
        <section className="home-rails-section watchlist-rails-section" aria-label="Saved titles">
          <ErrorBoundary>
            {myList.length === 0 || (inCollectionView && activeLiveCount === 0) ? (
              <>
                <EmptyState
                  icon={
                    inCollectionView ? (
                      <FolderOpen size={36} strokeWidth={1.5} color="#52525b" />
                    ) : (
                      <Bookmark size={36} strokeWidth={1.5} color="#52525b" />
                    )
                  }
                  title={inCollectionView ? "This collection is empty" : "Your list is empty"}
                  description={
                    inCollectionView
                      ? `Add some of your saved titles to start filling "${activeCollection.name}".`
                      : "Add movies and series to your list to save them for later."
                  }
                  actions={
                    inCollectionView ? (
                      <button
                        type="button"
                        className={ACCENT_PILL}
                        onClick={() => setAddTitlesOpen(true)}
                      >
                        <Plus size={16} /> Add Titles
                      </button>
                    ) : (
                      <button
                        type="button"
                        className={ACCENT_PILL}
                        onClick={() => navigate("/")}
                      >
                        <Bookmark size={16} /> Discover Content
                      </button>
                    )
                  }
                />
                {!inCollectionView && myList.length === 0 && popularPicks.length > 0 && (
                  <HomeRail
                    rowIndex={0}
                    title="Popular picks"
                    movies={popularPicks}
                    renderItem={(movie, index, detailToken) => (
                      <HomeCard
                        key={movie.id}
                        movie={movie}
                        index={index}
                        eager={index < 6}
                        detailToken={detailToken}
                      />
                    )}
                  />
                )}
              </>
            ) : filteredAndSortedList.length === 0 ? (
              <EmptyState
                icon="search"
                title="No titles found"
                description={
                  searchQuery
                    ? `No saved titles match "${searchQuery}".`
                    : "No items match this filter."
                }
              />
            ) : (
              <div className="sh in watchlist-grid-section">
                {!inCollectionView && (
                  <div className="sh-head">
                    <h2>Saved Titles</h2>
                  </div>
                )}
                <div className="gr watchlist-gr">
                  {visibleResults.map((movie, idx) => {
                    const isSelected = selectedIds.has(movie.id);
                    const inCollection = collectionForTitle.get(movie.id);
                    const detailToken = `${
                      inCollectionView ? `collection:${activeCollection.id}` : "list"
                    }:${idx}:${movie.id}`;

                    return (
                      <div
                        key={movie.id}
                        className={`wl-card-wrap${isSelectMode ? " is-selecting" : ""}${
                          isSelected ? " is-selected" : ""
                        }`}
                        style={{ "--i": Math.min(idx % 20, 6) }}
                      >
                        <HomeCard
                          movie={movie}
                          index={idx % 20}
                          eager={idx < 12}
                          detailToken={detailToken}
                          hideActions={isSelectMode}
                          hideListAction={inCollectionView}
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
                        ) : inCollectionView ? (
                          <button
                            type="button"
                            className="card-remove-button wl-card-action"
                            onClick={(e) => handleRemoveFromCollection(e, movie)}
                            title="Remove from Collection"
                            aria-label={`Remove ${movie.title} from this collection`}
                          >
                            <X size={14} />
                          </button>
                        ) : (
                          <button
                            type="button"
                            className={`card-add-collection-button wl-card-action${
                              inCollection ? " is-assigned" : ""
                            }`}
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              setPickerMovie(movie);
                            }}
                            title={
                              inCollection
                                ? `In "${
                                    collections.find((c) => c.id === inCollection)?.name ||
                                    "collection"
                                  }" — edit`
                                : "Add to / remove from collection"
                            }
                            aria-label={`Add ${movie.title} to a collection`}
                          >
                            {inCollection ? <FolderOpen size={14} /> : <FolderPlus size={14} />}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
                {filteredAndSortedList.length > 20 && (
                  <div className="discover-loadmore" aria-live="polite">
                    {hasMore ? (
                      <span className="loading-dots" aria-hidden="true">
                        <span />
                        <span />
                        <span />
                      </span>
                    ) : (
                      <span className="discover-loadmore__end">You have reached the end</span>
                    )}
                  </div>
                )}
                <div ref={listEndRef} className="h-px" aria-hidden="true" />
              </div>
            )}
          </ErrorBoundary>
        </section>
      </div>

      <AnimatePresence>
        {isSelectMode && (
          <motion.div
            className="wl-select-bar glass"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            transition={{ duration: DURATION.FAST, ease: EASE_OUT }}
          >
            <span className="wl-select-bar__count">{selectedIds.size} selected</span>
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
          </motion.div>
        )}
      </AnimatePresence>

      <CollectionNameDialog
        open={Boolean(nameDialog)}
        title={nameDialog?.mode === "create" ? "Create Collection" : "Rename Collection"}
        initial={nameDialog?.mode === "rename" ? nameDialog.collection?.name || "" : ""}
        submitLabel={nameDialog?.mode === "create" ? "Create" : "Rename"}
        onSubmit={nameDialog?.mode === "create" ? handleCreate : handleRename}
        onClose={() => setNameDialog(null)}
      />

      <AddTitlesDialog
        open={addTitlesOpen && Boolean(activeCollection)}
        candidates={myList}
        assignedIds={assignedIds}
        onConfirm={confirmAdd}
        onClose={() => setAddTitlesOpen(false)}
      />

      <CollectionPickerDialog
        open={Boolean(pickerMovie)}
        movie={pickerMovie}
        collections={collections}
        onToggle={toggleInCollection}
        onCreateWithItems={(name, movieIds, visibility) =>
          confirmPickerCreate(name, movieIds?.[0] ?? pickerMovie?.id, visibility)
        }
        onClose={() => setPickerMovie(null)}
      />

      <ConfirmDialogRenderer />
      {modalHost}
    </div>
  );
}
