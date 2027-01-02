import { AnimatePresence, motion } from "framer-motion";
import { useRef } from "react";
import { CinemaImage } from "../apple/CinemaImage";
import {
  IconChevronLeft,
  IconChevronRight,
  IconClose,
  IconEpisodes,
  IconNextEp,
  IconPlay,
  IconPrevEp,
} from "./icons";

const DRAWER_SPRING = { type: "spring", stiffness: 360, damping: 32, mass: 0.85 };
const EASE = [0.22, 1, 0.36, 1];

function fmt(seconds) {
  const s = Math.max(0, Math.floor(Number(seconds) || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return h > 0
    ? `${h}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`
    : `${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
}

export function CinemaDrawer({
  isSeries = false,
  title = "",
  infoHeading,
  infoMeta = "",
  synopsis,
  backdropUrl = "",
  posterUrl = "",
  qualityLabel = "",
  audioLabel = "",
  activeSourceLabel = "",
  playbackRate = 1,
  playerMode = "streamly",
  currentChapterTitle = "",
  watchedEpisodes,
  season = 1,
  seasonsAvailable = [],
  onSelectSeason,
  onOpenLibrary,
  onClose,
  nextEpisode,
  activeTab,
  currentSeconds = 0,
  duration = 0,
  chapters = [],
  episodes = [],
  currentEpisodeNumber,
  onSelectEpisode,
  showEpisodeNav = false,
  prevDisabled = true,
  nextDisabled = true,
  onPrevEpisode,
  onNextEpisode,
  onRestart,
  onSelectNextEpisode,
  onSeekChapter,
}) {
  const railRef = useRef(null);
  const heading = infoHeading || (isSeries ? "About This Episode" : "About This Movie");
  const isEpisodeMode = isSeries && episodes.length > 0;
  const durNum = Number(duration) || 0;
  const curNum = Number(currentSeconds) || 0;
  const progressPct = durNum > 0 ? Math.min(100, Math.max(0, (curNum / durNum) * 100)) : 0;
  const remainingSec = Math.max(0, durNum - curNum);
  const artSrc = posterUrl || backdropUrl || "";

  const specs = [
    qualityLabel ? { label: "Quality", value: qualityLabel, accent: true } : null,
    audioLabel ? { label: "Audio", value: audioLabel } : null,
    activeSourceLabel ? { label: "Source", value: `SRC · ${activeSourceLabel}` } : null,
    { label: "Speed", value: `${Number(playbackRate || 1)}×` },
    { label: "Engine", value: playerMode === "embed" ? "Embed" : "Streamly" },
    !isEpisodeMode && currentChapterTitle ? { label: "Scene", value: currentChapterTitle } : null,
  ].filter(Boolean);

  const items = isEpisodeMode
    ? episodes.map((ep) => ({
        key: `ep-${ep.number}`,
        type: "episode",
        number: ep.number,
        title: ep.title || `Episode ${ep.number}`,
        description: ep.description || ep.overview || "",
        image: ep.thumbnailUrl,
        isCurrent: ep.number === currentEpisodeNumber,
        isWatched: Boolean(watchedEpisodes?.has?.(`${season}:${ep.number}`)),
        disabled: ep.aired === false,
        meta: `E${ep.number}${ep.airLabel ? ` · ${ep.airLabel}` : ep.duration ? ` · ${ep.duration}` : ""}`,
        progress: ep.number === currentEpisodeNumber ? progressPct : 0,
      }))
    : chapters.map((chapter, idx) => {
        const nextStart = idx + 1 < chapters.length ? chapters[idx + 1].start : durNum;
        const chapterDuration = Math.max(1, nextStart - chapter.start);
        const isCurrent = curNum >= chapter.start && curNum < nextStart;
        return {
          key: `ch-${chapter.start}-${chapter.title}`,
          type: "chapter",
          title: chapter.title,
          description: "",
          image: chapter.thumbnailUrl,
          isCurrent,
          isWatched: false,
          disabled: false,
          meta: `${fmt(chapter.start)} · ${Math.max(1, Math.round(chapterDuration / 60))}m`,
          progress: isCurrent
            ? Math.min(100, Math.max(4, ((curNum - chapter.start) / chapterDuration) * 100))
            : curNum >= nextStart
              ? 100
              : 0,
          start: chapter.start,
        };
      });

  const scrollRail = (dir) => {
    const el = railRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * Math.max(260, el.clientWidth * 0.7), behavior: "smooth" });
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20, scale: 0.988 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 14, scale: 0.988 }}
      transition={DRAWER_SPRING}
      className="sc-drawer"
      data-player-control-surface="true"
    >
      {backdropUrl ? (
        <div
          className="sc-drawer-backdrop"
          style={{ backgroundImage: `url("${backdropUrl}")` }}
          aria-hidden="true"
        />
      ) : null}
      <div className="sc-drawer-vignette" aria-hidden="true" />

      {typeof onClose === "function" ? (
        <motion.button
          type="button"
          whileHover={{ scale: 1.06 }}
          whileTap={{ scale: 0.92 }}
          aria-label="Close panel"
          onClick={onClose}
          className="sc-drawer-close"
        >
          <IconClose size={14} />
        </motion.button>
      ) : null}

      <div className="sc-drawer-inner">
        <AnimatePresence mode="wait" initial={false}>
          {activeTab === "info" ? (
            <motion.div
              key="drawer-info"
              role="tabpanel"
              initial={{ opacity: 0, x: -12 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 10 }}
              transition={{ duration: 0.2, ease: EASE }}
              className="sc-drawer-dossier"
            >
              {artSrc ? (
                <div className="sc-dossier-art">
                  <CinemaImage
                    src={artSrc}
                    alt={title || heading}
                    fallbackTitle={title || heading}
                    className="w-full h-full object-cover"
                  />
                  <span className="sc-dossier-art-badge">
                    {isSeries ? `S${season} · E${currentEpisodeNumber}` : "FEATURE"}
                  </span>
                </div>
              ) : null}

              <div className="sc-dossier-body">
                <div className="sc-dossier-head">
                  <div>
                    <span className="sc-dossier-eyebrow">
                      {isSeries ? "Episode Dossier" : "Screening Notes"}
                    </span>
                    <h2 className="sc-drawer-title">{heading}</h2>
                  </div>
                  {infoMeta ? <span className="sc-drawer-meta">{infoMeta}</span> : null}
                </div>

                <p className="sc-drawer-synopsis">
                  {synopsis || "No synopsis is available for this title yet."}
                </p>

                {durNum > 0 ? (
                  <div className="sc-dossier-progress-wrap">
                    <div className="sc-dossier-progress-track">
                      <motion.div
                        className="sc-dossier-progress-fill"
                        initial={{ width: 0 }}
                        animate={{ width: `${progressPct}%` }}
                        transition={{ duration: 0.55, ease: EASE }}
                      />
                    </div>
                    <div className="sc-dossier-progress-meta">
                      <span>{fmt(curNum)} elapsed</span>
                      <span>{Math.round(progressPct)}%</span>
                      <span>{fmt(remainingSec)} remaining</span>
                    </div>
                  </div>
                ) : null}

                {specs.length > 0 ? (
                  <div className="sc-spec-grid">
                    {specs.map((spec) => (
                      <div
                        key={spec.label}
                        className={`sc-spec-cell ${spec.accent ? "is-accent" : ""}`}
                      >
                        <span className="sc-spec-cell-label">{spec.label}</span>
                        <span className="sc-spec-cell-value">{spec.value}</span>
                      </div>
                    ))}
                  </div>
                ) : null}

                <div className="sc-drawer-actions">
                  <motion.button
                    type="button"
                    whileHover={{ y: -1 }}
                    whileTap={{ scale: 0.96 }}
                    onClick={onRestart}
                    className="sc-action-btn sc-action-btn--primary"
                  >
                    Start from Beginning
                  </motion.button>
                  {showEpisodeNav ? (
                    <>
                      <motion.button
                        type="button"
                        whileTap={prevDisabled ? undefined : { scale: 0.96 }}
                        disabled={prevDisabled}
                        onClick={onPrevEpisode}
                        className="sc-action-btn"
                      >
                        <IconPrevEp size={13} />
                        <span>Previous Episode</span>
                      </motion.button>
                      <motion.button
                        type="button"
                        whileTap={nextDisabled ? undefined : { scale: 0.96 }}
                        disabled={nextDisabled}
                        onClick={onNextEpisode}
                        className="sc-action-btn"
                      >
                        <span>Next Episode</span>
                        <IconNextEp size={13} />
                      </motion.button>
                    </>
                  ) : null}
                  {typeof onOpenLibrary === "function" ? (
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.96 }}
                      onClick={onOpenLibrary}
                      className="sc-action-btn"
                    >
                      <IconEpisodes size={13} />
                      <span>Browse All</span>
                    </motion.button>
                  ) : null}
                </div>
              </div>

              {nextEpisode ? (
                <motion.button
                  type="button"
                  whileHover={{ y: -2, scale: 1.01 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => onSelectNextEpisode?.(nextEpisode.id)}
                  className="sc-next-inline"
                >
                  <div className="sc-next-inline-thumb">
                    <CinemaImage
                      src={nextEpisode.thumbnailUrl}
                      alt={nextEpisode.title}
                      fallbackTitle={nextEpisode.title}
                      className="w-full h-full object-cover"
                    />
                    <span className="sc-next-inline-play" aria-hidden="true">
                      <IconPlay size={14} />
                    </span>
                  </div>
                  <div className="sc-next-inline-copy">
                    <span className="sc-ep-label">{nextEpisode.label}</span>
                    <span className="sc-ep-title">{nextEpisode.title}</span>
                    <span className="sc-next-inline-cta">Play next →</span>
                  </div>
                </motion.button>
              ) : null}
            </motion.div>
          ) : (
            <motion.div
              key="drawer-rail"
              role="tabpanel"
              initial={{ opacity: 0, x: 12 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -10 }}
              transition={{ duration: 0.2, ease: EASE }}
              className="sc-rail-panel"
            >
              <div className="sc-rail-head">
                <div className="sc-rail-head-left">
                  <span className="sc-dossier-eyebrow">
                    {isEpisodeMode ? `Season ${season}` : "Scene Index"}
                  </span>
                  <span className="sc-rail-count">
                    {items.length} {isEpisodeMode ? (items.length === 1 ? "Episode" : "Episodes") : items.length === 1 ? "Chapter" : "Chapters"}
                  </span>

                  {isEpisodeMode && seasonsAvailable.length > 1 && typeof onSelectSeason === "function" ? (
                    <div className="sc-drawer-seasons" role="tablist" aria-label="Seasons">
                      {seasonsAvailable.map((s) => {
                        const active = Number(s) === Number(season);
                        return (
                          <button
                            key={s}
                            type="button"
                            role="tab"
                            aria-selected={active}
                            onClick={() => onSelectSeason(s)}
                            className={`sc-drawer-season-btn ${active ? "is-active" : ""}`}
                          >
                            {active ? (
                              <motion.span
                                layoutId="sc-drawer-season-pill"
                                transition={{ type: "spring", stiffness: 460, damping: 34 }}
                                className="sc-drawer-season-pill"
                              />
                            ) : null}
                            <span className="relative z-10">S{s}</span>
                          </button>
                        );
                      })}
                    </div>
                  ) : null}
                </div>

                {items.length > 3 ? (
                  <div className="sc-rail-arrows">
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.9 }}
                      aria-label="Scroll left"
                      onClick={() => scrollRail(-1)}
                      className="sc-rail-arrow"
                    >
                      <IconChevronLeft size={14} />
                    </motion.button>
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.9 }}
                      aria-label="Scroll right"
                      onClick={() => scrollRail(1)}
                      className="sc-rail-arrow"
                    >
                      <IconChevronRight size={14} />
                    </motion.button>
                  </div>
                ) : null}
              </div>

              <div ref={railRef} className="sc-ep-rail sc-scroll">
                {items.length === 0 ? (
                  <p className="sc-popup-empty">
                    {isSeries
                      ? "No episodes are available for this season."
                      : "No chapters were detected for this title."}
                  </p>
                ) : (
                  items.map((item, idx) => (
                    <motion.button
                      key={item.key}
                      type="button"
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.22, delay: Math.min(idx * 0.03, 0.24), ease: EASE }}
                      whileHover={item.disabled ? undefined : { y: -3 }}
                      whileTap={item.disabled ? undefined : { scale: 0.98 }}
                      disabled={item.disabled === true}
                      onClick={() => {
                        if (item.disabled) return;
                        if (item.type === "episode") onSelectEpisode?.(item.number);
                        else onSeekChapter?.(item.start);
                      }}
                      className={`sc-ep-card ${item.isCurrent ? "is-current" : ""}`}
                    >
                      <div className="sc-ep-thumb">
                        <CinemaImage
                          src={item.image}
                          alt={item.title}
                          fallbackTitle={item.title}
                          className="w-full h-full object-cover sc-ep-img"
                        />
                        {item.isCurrent ? (
                          <span className="sc-ep-playing-badge">
                            <span className="sc-live-dot is-busy" aria-hidden="true" />
                            <span>NOW</span>
                          </span>
                        ) : item.isWatched ? (
                          <span className="sc-ep-watched-badge">WATCHED</span>
                        ) : null}
                        {item.progress > 0 ? (
                          <div className="sc-ep-progress-track">
                            <div
                              className="sc-ep-progress-fill"
                              style={{ width: `${item.progress}%` }}
                            />
                          </div>
                        ) : null}
                      </div>
                      <span className="sc-ep-label">{item.meta}</span>
                      <span className="sc-ep-title">{item.title}</span>
                      {item.description ? (
                        <span className="sc-ep-desc">{item.description}</span>
                      ) : null}
                    </motion.button>
                  ))
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
}

export default CinemaDrawer;
