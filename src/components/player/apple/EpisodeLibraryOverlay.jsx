import { useEffect, useRef } from "react";
import { motion } from "framer-motion";
import { Check, ChevronLeft, ChevronRight } from "lucide-react";
import { BUTTON_LIQUID_SPRING, LIQUID_EASE, LIQUID_SPRING, liquidButtonMotion } from "./motion";
import { CinemaImage } from "./CinemaImage";

/* Full-frame episode library: season pills plus the episode cards. */
export function EpisodeLibraryOverlay({
  seasons = [],
  season,
  onSelectSeason,
  episodes = [],
  currentEpisodeNumber,
  watchedEpisodes = null,
  showEpisodeNav = false,
  prevDisabled = true,
  nextDisabled = true,
  onPrevEpisode,
  onNextEpisode,
  onSelectEpisode,
  onClose,
}) {
  const watchedSet = new Set(
    watchedEpisodes && Array.isArray(watchedEpisodes[season]) ? watchedEpisodes[season] : []
  );
  const activeCardRef = useRef(null);

  useEffect(() => {
    const el = activeCardRef.current;
    if (el && typeof el.scrollIntoView === "function") {
      el.scrollIntoView({ block: "center", behavior: "smooth" });
    }
  }, [season, currentEpisodeNumber]);

  return (
    <motion.div
      role="dialog"
      aria-label="Episode library"
      initial={{ opacity: 0, backdropFilter: "blur(0px)" }}
      animate={{ opacity: 1, backdropFilter: "blur(24px)" }}
      exit={{ opacity: 0, backdropFilter: "blur(0px)" }}
      transition={{ duration: 0.3, ease: LIQUID_EASE }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="ap-library-backdrop"
    >
      <motion.div
        initial={{ opacity: 0, y: 24, scale: 0.96, filter: "blur(8px)" }}
        animate={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)" }}
        exit={{ opacity: 0, y: 18, scale: 0.96, filter: "blur(8px)" }}
        transition={LIQUID_SPRING}
        className="ap-library-panel"
      >
        <div className="flex items-center justify-between gap-3 flex-wrap shrink-0">
          <div>
            <p className="font-label text-label-sm text-dark-on-surface-variant">Season {season}</p>
            <h2 className="font-display text-headline-lg text-dark-on-surface">Episodes</h2>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {showEpisodeNav ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={prevDisabled}
                  onClick={onPrevEpisode}
                  aria-label="Previous episode"
                  className="glass-track ap-ep-nav-btn font-label text-label-sm"
                >
                  <ChevronLeft size={14} aria-hidden="true" />
                  <span>Prev</span>
                </button>
                <button
                  type="button"
                  disabled={nextDisabled}
                  onClick={onNextEpisode}
                  aria-label="Next episode"
                  className="glass-track ap-ep-nav-btn font-label text-label-sm"
                >
                  <span>Next</span>
                  <ChevronRight size={14} aria-hidden="true" />
                </button>
              </div>
            ) : null}

            {seasons.length > 1 ? (
              <div className="glass-track ap-library-seasons">
                {seasons.map((s) => {
                  const active = s === season;
                  return (
                    <button
                      key={s}
                      type="button"
                      aria-pressed={active}
                      onClick={() => onSelectSeason?.(s)}
                      className={`ap-library-season-btn font-label text-label-sm ${
                        active
                          ? "ap-library-season-btn--selected"
                          : "ap-library-season-btn--idle"
                      }`}
                    >
                      {active ? (
                        <motion.span
                          layoutId="apple-season-pill"
                          transition={BUTTON_LIQUID_SPRING}
                          className="ap-seg-pill"
                        />
                      ) : null}
                      <span className="relative z-10">S{s}</span>
                    </button>
                  );
                })}
              </div>
            ) : null}

            <motion.button
              type="button"
              {...liquidButtonMotion}
              onClick={onClose}
              className="liquid-glass ap-pill-btn ap-liquid-hover-invert font-label text-label-lg text-dark-on-surface"
            >
              Resume Playback
            </motion.button>
          </div>
        </div>

        <div className="ap-library-grid np-apple-scroll">
          {episodes.length === 0 ? (
            <p className="col-span-2 font-body text-body-md text-dark-on-surface-variant">
              No episodes are listed for this season.
            </p>
          ) : null}
          {episodes.map((ep, idx) => {
            const number = ep.number ?? ep.episodeNumber;
            const active = number === currentEpisodeNumber;
            const watched = watchedSet.has(number);
            const unaired = ep.aired === false;
            return (
              <motion.button
                key={`${ep.seasonNumber ?? "s"}-${number}`}
                ref={active ? activeCardRef : undefined}
                type="button"
                disabled={unaired}
                aria-current={active ? "true" : undefined}
                initial={{ opacity: 0, y: 18, scale: 0.96 }}
                animate={{ opacity: unaired ? 0.55 : 1, y: 0, scale: 1 }}
                transition={{ ...LIQUID_SPRING, delay: Math.min(idx, 10) * 0.05 }}
                whileHover={unaired ? undefined : { y: -4, scale: 1.02 }}
                whileTap={unaired ? undefined : { scale: 0.975 }}
                onClick={() => {
                  if (!unaired) onSelectEpisode?.(number);
                }}
                className={`liquid-glass ap-library-card ${
                  active ? "ap-library-card--active" : ""
                } ${unaired ? "cursor-not-allowed opacity-55" : ""}`}
              >
                <div className="relative w-full aspect-video rounded-lg overflow-hidden">
                  <CinemaImage
                    src={ep.thumbnailUrl}
                    alt={ep.title}
                    fallbackTitle={ep.title}
                    className="w-full h-full object-cover transition-transform duration-500 ease-out hover:scale-105"
                  />
                  {active ? (
                    <motion.div
                      initial={{ opacity: 0, scale: 0.85 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={BUTTON_LIQUID_SPRING}
                      className="ap-now-playing-badge font-label text-label-sm text-dark-on-surface"
                    >
                      Now Playing
                    </motion.div>
                  ) : null}
                  {unaired ? (
                    <div className="ap-unaired-badge font-label text-label-sm">
                      {ep.airLabel || "Upcoming"}
                    </div>
                  ) : watched && !active ? (
                    <div className="absolute top-2.5 right-2.5 w-6 h-6 rounded-full bg-dark-surface-container-lowest/85 flex items-center justify-center text-dark-on-surface">
                      <Check size={14} aria-hidden="true" />
                    </div>
                  ) : null}
                </div>
                <div className="flex items-center justify-between gap-2 w-full">
                  <span className="font-label text-label-sm text-dark-primary">
                    Episode {number}
                  </span>
                  <span className="font-mono text-mono-time text-dark-on-surface-variant tabular-nums">
                    {ep.duration || ""}
                  </span>
                </div>
                <h3 className="font-headline text-title-md text-dark-on-surface">
                  {ep.title || `Episode ${number}`}
                </h3>
                <p className="font-body text-body-md text-dark-on-surface-variant line-clamp-2">
                  {ep.description || ""}
                </p>
              </motion.button>
            );
          })}
        </div>
      </motion.div>
    </motion.div>
  );
}

export default EpisodeLibraryOverlay;
