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
  synopsis,
  nextEpisode,
  activeTab,
  currentSeconds,
  duration,
  chapters = [],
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
      <div className="p-1 relative">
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
              className="liquid-glass pointer-events-auto rounded-xl p-gutter-lg"
            >
              <div role="tabpanel" className="grid grid-cols-1 md:grid-cols-3 gap-gutter-lg items-center">
                <div className="md:col-span-2 flex flex-col gap-gutter-sm">
                  <div className="flex items-center gap-gutter-md flex-wrap">
                    <h2 className="font-headline text-title-md text-dark-on-surface">
                      About this episode
                    </h2>
                    <motion.button
                      type="button"
                      whileHover={{ scale: 1.04 }}
                      whileTap={{ scale: 0.94 }}
                      transition={BUTTON_LIQUID_SPRING}
                      onClick={onRestart}
                      className="glass-track px-gutter-md py-1 rounded-full hover:bg-dark-on-surface hover:border-dark-on-surface hover:text-dark-surface-container-lowest font-label text-label-sm text-dark-on-surface transition-colors duration-200 cursor-pointer whitespace-nowrap"
                    >
                      Start from Beginning
                    </motion.button>
                  </div>
                  <p className="font-body text-body-md text-dark-on-surface-variant text-pretty line-clamp-4">
                    {synopsis || "No synopsis is available for this episode yet."}
                  </p>
                </div>

                {nextEpisode ? (
                  <motion.button
                    type="button"
                    whileHover={{ scale: 1.025, y: -2 }}
                    whileTap={{ scale: 0.97 }}
                    transition={BUTTON_LIQUID_SPRING}
                    onClick={() => onSelectNextEpisode?.(nextEpisode.id)}
                    className="glass-track flex items-center gap-gutter-md p-gutter-sm rounded-lg text-left hover:bg-dark-surface-bright/40 transition-colors cursor-pointer group"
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
              className="pt-gutter-xs pointer-events-auto"
            >
              <div role="tabpanel" className="grid grid-cols-3 gap-gutter-xl">
                {chapters.length === 0 ? (
                  <p className="col-span-3 font-body text-body-md text-dark-on-surface-variant/80 px-1">
                    No chapters were detected for this title.
                  </p>
                ) : null}
                {chapters.map((chapter, idx) => {
                  const nextStart = idx + 1 < chapters.length ? chapters[idx + 1].start : duration;
                  const isCurrent = currentSeconds >= chapter.start && currentSeconds < nextStart;
                  const chapterDuration = Math.max(1, nextStart - chapter.start);
                  const chapterProgress = isCurrent
                    ? Math.min(
                        100,
                        Math.max(4, ((currentSeconds - chapter.start) / chapterDuration) * 100)
                      )
                    : 0;

                  return (
                    <motion.button
                      key={`${chapter.title}-${chapter.start}`}
                      type="button"
                      initial={{ opacity: 0, y: 14, scale: 0.96 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      transition={{ ...LIQUID_SPRING, delay: idx * 0.045 }}
                      whileHover={{ y: -4, scale: 1.025 }}
                      whileTap={liquidButtonMotion.whileTap}
                      onClick={() => onSeekChapter?.(chapter.start)}
                      className="group text-left flex flex-col gap-gutter-sm rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-dark-primary cursor-pointer"
                    >
                      <div
                        className={`relative w-full aspect-video rounded-lg overflow-hidden transition-all duration-500 ease-out ${
                          isCurrent
                            ? "ring-2 ring-dark-primary shadow-[0_12px_36px_rgba(62,144,255,0.3)]"
                            : "border border-dark-outline-variant/30 opacity-65 group-hover:opacity-90 group-hover:ring-1 group-hover:ring-dark-on-surface/40"
                        }`}
                      >
                        <CinemaImage
                          src={chapter.thumbnailUrl}
                          alt={chapter.title}
                          fallbackTitle={chapter.title}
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
                              className="absolute top-2.5 left-2.5 px-gutter-sm py-0.5 rounded-full bg-dark-primary text-dark-on-primary-container font-label text-label-sm font-semibold shadow-md"
                            >
                              Playing
                            </motion.div>
                          ) : null}
                        </AnimatePresence>

                        {isCurrent ? (
                          <div className="absolute inset-x-0 bottom-0 h-1 bg-dark-surface-container-lowest/70">
                            <motion.div
                              animate={{ width: `${chapterProgress}%` }}
                              transition={LIQUID_SPRING}
                              className="h-full bg-dark-primary"
                            />
                          </div>
                        ) : null}
                      </div>

                      <div className="flex items-center justify-between px-1 gap-2">
                        <span
                          className={`font-label text-label-lg truncate transition-colors duration-300 ${
                            isCurrent
                              ? "text-dark-on-surface font-semibold"
                              : "text-dark-on-surface-variant/55 group-hover:text-dark-on-surface/90"
                          }`}
                        >
                          {chapter.title}
                        </span>
                        <span
                          className={`font-mono text-mono-time tabular-nums shrink-0 transition-colors duration-300 ${
                            isCurrent
                              ? "text-dark-primary"
                              : "text-dark-on-surface-variant/45 group-hover:text-dark-on-surface-variant"
                          }`}
                        >
                          {fmt(chapter.start)} · {Math.max(1, Math.round(chapterDuration / 60))}m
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
