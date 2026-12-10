import { AnimatePresence, motion } from "framer-motion";
import { useRef } from "react";
import {
  BUTTON_LIQUID_SPRING,
  FLUID_MORPH_SPRING,
  LIQUID_EASE,
  LIQUID_SPRING,
  drawerTabVariants,
  liquidButtonMotion,
} from "./motion";
import { CinemaImage } from "./CinemaImage";

const TAB_ORDER = { info: 0, chapters: 1 };

function fmt(seconds) {
  const s = Math.max(0, Math.floor(Number(seconds) || 0));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/* Info / Chapters drawer that expands above the transport bar. */
export function ContentDrawer({
  isSeries = false,
  infoHeading,
  infoMeta = "",
  synopsis,
  nextEpisode,
  activeTab,
  currentSeconds,
  duration,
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
  const prevTabRef = useRef(activeTab);
  const directionRef = useRef(1);

  if (prevTabRef.current !== activeTab) {
    directionRef.current = TAB_ORDER[activeTab] >= TAB_ORDER[prevTabRef.current] ? 1 : -1;
    prevTabRef.current = activeTab;
  }

  const heading = infoHeading || (isSeries ? "About This Episode" : "About This Movie");

  /* For a series the second tab lists episodes, not scene chapters — a viewer
     picking a jump point wants the next episode, not "Opening Credits". The
     scrubber keeps the chapter/credits tick marks either way. */
  const isEpisodeMode = isSeries && episodes.length > 0;

  const items = isEpisodeMode
    ? episodes.map((ep) => ({
        key: `ep-${ep.number}`,
        type: "episode",
        number: ep.number,
        title: ep.title || `Episode ${ep.number}`,
        image: ep.thumbnailUrl,
        isCurrent: ep.number === currentEpisodeNumber,
        disabled: ep.aired === false,
        meta: `E${ep.number}${ep.airLabel ? ` · ${ep.airLabel}` : ep.duration ? ` · ${ep.duration}` : ""}`,
        progress: 0,
      }))
    : chapters.map((chapter, idx) => {
        const nextStart = idx + 1 < chapters.length ? chapters[idx + 1].start : duration;
        const chapterDuration = Math.max(1, nextStart - chapter.start);
        const isCurrent = currentSeconds >= chapter.start && currentSeconds < nextStart;
        return {
          key: `ch-${chapter.start}-${chapter.title}`,
          type: "chapter",
          title: chapter.title,
          image: chapter.thumbnailUrl,
          isCurrent,
          meta: `${fmt(chapter.start)} · ${Math.max(1, Math.round(chapterDuration / 60))}m`,
          progress: isCurrent
            ? Math.min(100, Math.max(4, ((currentSeconds - chapter.start) / chapterDuration) * 100))
            : 0,
          start: chapter.start,
        };
      });

  return (
    <motion.div
      initial={{ opacity: 0, height: 0, y: 20, filter: "blur(10px)" }}
      animate={{ opacity: 1, height: "auto", y: 0, filter: "blur(0px)" }}
      exit={{ opacity: 0, height: 0, y: 18, filter: "blur(10px)" }}
      transition={{
        height: FLUID_MORPH_SPRING,
        y: LIQUID_SPRING,
        opacity: { duration: 0.34, ease: LIQUID_EASE },
        filter: { duration: 0.36, ease: LIQUID_EASE },
      }}
      className="pointer-events-none overflow-hidden"
    >
      <div className="ap-drawer-inner">
        <AnimatePresence mode="popLayout" initial={false} custom={directionRef.current}>
          {activeTab === "info" ? (
            <motion.div
              key="drawer-info"
              custom={directionRef.current}
              variants={drawerTabVariants}
              initial="enter"
              animate="center"
              exit="exit"
              data-player-control-surface="true"
              className="liquid-glass ap-info-card"
            >
              <div role="tabpanel" className="grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
                <div className={nextEpisode ? "md:col-span-2 flex flex-col gap-2" : "md:col-span-3 flex flex-col gap-2"}>
                  <div className="flex items-center gap-3 flex-wrap">
                    <h2 className="font-headline text-title-md text-dark-on-surface">
                      {heading}
                    </h2>
                    {infoMeta ? (
                      <span className="font-mono text-mono-time text-dark-on-surface-variant">
                        {infoMeta}
                      </span>
                    ) : null}
                    <motion.button
                      type="button"
                      whileHover={{ scale: 1.04 }}
                      whileTap={{ scale: 0.94 }}
                      transition={BUTTON_LIQUID_SPRING}
                      onClick={onRestart}
                      className="glass-track ap-restart-btn font-label text-label-sm"
                    >
                      Start from Beginning
                    </motion.button>
                    {showEpisodeNav ? (
                      <>
                        <button
                          type="button"
                          disabled={prevDisabled}
                          onClick={onPrevEpisode}
                          className="glass-track ap-ep-nav-btn font-label text-label-sm"
                        >
                          Previous Episode
                        </button>
                        <button
                          type="button"
                          disabled={nextDisabled}
                          onClick={onNextEpisode}
                          className="glass-track ap-ep-nav-btn font-label text-label-sm"
                        >
                          Next Episode
                        </button>
                      </>
                    ) : null}
                  </div>
                  <p className="font-body text-body-md text-dark-on-surface-variant text-pretty line-clamp-4">
                    {synopsis || "No synopsis is available for this title yet."}
                  </p>
                </div>

                {nextEpisode ? (
                  <motion.button
                    type="button"
                    whileHover={{ scale: 1.025, y: -2 }}
                    whileTap={{ scale: 0.97 }}
                    transition={BUTTON_LIQUID_SPRING}
                    onClick={() => onSelectNextEpisode?.(nextEpisode.id)}
                    className="glass-track ap-next-ep-card group"
                  >
                    <CinemaImage
                      src={nextEpisode.thumbnailUrl}
                      alt={nextEpisode.title}
                      fallbackTitle={nextEpisode.title}
                      className="w-24 aspect-video object-cover rounded-sm shrink-0"
                    />
                    <div className="min-w-0">
                      <span className="font-label text-label-sm text-dark-primary block truncate">
                        {nextEpisode.label}
                      </span>
                      <p className="font-label text-label-lg text-dark-on-surface group-hover:underline truncate">
                        {nextEpisode.title}
                      </p>
                    </div>
                  </motion.button>
                ) : null}
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="drawer-chapters"
              custom={directionRef.current}
              variants={drawerTabVariants}
              initial="enter"
              animate="center"
              exit="exit"
              data-player-control-surface="true"
              className="ap-chapters-wrap"
            >
              <div
                role="tabpanel"
                className={`${isEpisodeMode ? "ap-episodes-rail" : "ap-chapters-grid"} np-apple-scroll`}
              >
                {items.length === 0 ? (
                  <p className="col-span-3 font-body text-body-md text-dark-on-surface-variant/80">
                    {isSeries
                      ? "No episodes are available for this season."
                      : "No chapters were detected for this title."}
                  </p>
                ) : null}
                {items.map((item, idx) => {
                  const isCurrent = item.isCurrent;

                  return (
                    <motion.button
                      key={item.key}
                      type="button"
                      disabled={item.disabled === true}
                      initial={{ opacity: 0, y: 14, scale: 0.96 }}
                      animate={{ opacity: item.disabled ? 0.45 : 1, y: 0, scale: 1 }}
                      transition={{ ...LIQUID_SPRING, delay: Math.min(idx, 6) * 0.045 }}
                      whileHover={item.disabled ? undefined : { y: -4, scale: 1.025 }}
                      whileTap={item.disabled ? undefined : liquidButtonMotion.whileTap}
                      onClick={() => {
                        if (item.disabled) return;
                        if (item.type === "episode") onSelectEpisode?.(item.number);
                        else onSeekChapter?.(item.start);
                      }}
                      className={`group ap-chapter-card focus:outline-none focus-visible:ring-2 focus-visible:ring-dark-primary${
                        isEpisodeMode ? " ap-chapter-card--episode" : ""
                      }${item.disabled ? " cursor-not-allowed" : ""}`}
                    >
                      <div
                        className={`ap-chapter-frame ${
                          isCurrent ? "ap-chapter-frame--current" : "ap-chapter-frame--idle"
                        }`}
                      >
                        <CinemaImage
                          src={item.image}
                          alt={item.title}
                          fallbackTitle={item.title}
                          className={`w-full h-full object-cover transition-all duration-500 ease-out group-hover:scale-105 ${
                            isCurrent
                              ? "saturate-[1.18] contrast-[1.04] brightness-105"
                              : "grayscale-[85%] saturate-[0.22] brightness-[0.72] contrast-[0.9] group-hover:grayscale-[35%] group-hover:saturate-[0.7] group-hover:brightness-90"
                          }`}
                        />

                        {!isCurrent ? (
                          <div className="absolute inset-0 bg-dark-surface-container-lowest/35 transition-opacity duration-300 group-hover:opacity-10 pointer-events-none" />
                        ) : null}

                        <AnimatePresence>
                          {isCurrent ? (
                            <motion.div
                              initial={{ opacity: 0, scale: 0.85 }}
                              animate={{ opacity: 1, scale: 1 }}
                              exit={{ opacity: 0, scale: 0.85 }}
                              transition={BUTTON_LIQUID_SPRING}
                              className="ap-chapter-badge font-label text-label-sm shadow-md"
                            >
                              Playing
                            </motion.div>
                          ) : null}
                        </AnimatePresence>

                        {isCurrent ? (
                          <div className="absolute inset-x-0 bottom-0 h-1 bg-dark-surface-container-lowest/70">
                            <motion.div
                              animate={{ width: `${item.progress}%` }}
                              transition={LIQUID_SPRING}
                              className="h-full bg-dark-primary"
                            />
                          </div>
                        ) : null}
                      </div>

                      <div className="ap-chapter-meta">
                        <span
                          className={`font-label text-label-lg truncate transition-colors duration-300 ${
                            isCurrent
                              ? "text-dark-on-surface font-semibold"
                              : "text-dark-on-surface-variant/55 group-hover:text-dark-on-surface/90"
                          }`}
                        >
                          {item.title}
                        </span>
                        <span
                          className={`font-mono text-mono-time tabular-nums shrink-0 transition-colors duration-300 ${
                            isCurrent
                              ? "text-dark-primary"
                              : "text-dark-on-surface-variant/45 group-hover:text-dark-on-surface-variant"
                          }`}
                        >
                          {item.meta}
                        </span>
                      </div>
                    </motion.button>
                  );
                })}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
}

export default ContentDrawer;
