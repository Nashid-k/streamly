import { motion } from "framer-motion";
import { Check } from "lucide-react";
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
  onSelectEpisode,
  onClose,
}) {
  const watchedSet = new Set(
    watchedEpisodes && Array.isArray(watchedEpisodes[season]) ? watchedEpisodes[season] : []
  );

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
      className="absolute inset-0 z-50 bg-dark-surface-container-lowest/80 flex flex-col justify-center px-section py-section"
    >
      <motion.div
        initial={{ opacity: 0, y: 24, scale: 0.96, filter: "blur(8px)" }}
        animate={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)" }}
        exit={{ opacity: 0, y: 18, scale: 0.96, filter: "blur(8px)" }}
        transition={LIQUID_SPRING}
        className="max-w-3xl w-full mx-auto flex flex-col gap-gutter-lg min-h-0"
      >
        <div className="flex items-center justify-between gap-gutter-md flex-wrap">
          <div>
            <p className="font-label text-label-sm text-dark-on-surface-variant">Season {season}</p>
            <h2 className="font-display text-headline-lg text-dark-on-surface">Episodes</h2>
          </div>

          <div className="flex items-center gap-gutter-sm flex-wrap">
            {seasons.length > 1 ? (
              <div className="glass-track p-1 rounded-full flex items-center gap-0.5">
                {seasons.map((s) => {
                  const active = s === season;
                  return (
                    <button
                      key={s}
                      type="button"
                      aria-pressed={active}
                      onClick={() => onSelectSeason?.(s)}
                      className={`relative px-gutter-md py-1 rounded-full font-label text-label-sm transition-colors cursor-pointer ${
                        active
                          ? "text-dark-surface-container-lowest"
                          : "text-dark-on-surface hover:bg-dark-surface-bright/40"
                      }`}
                    >
                      {active ? (
                        <motion.span
                          layoutId="apple-season-pill"
                          transition={BUTTON_LIQUID_SPRING}
                          className="absolute inset-0 rounded-full bg-dark-on-surface shadow-sm"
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
              className="liquid-glass px-gutter-lg py-gutter-sm rounded-full font-label text-label-lg text-dark-on-surface hover:bg-dark-on-surface hover:text-dark-surface-container-lowest transition-colors duration-200 cursor-pointer"
            >
              Resume Playback
            </motion.button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-xl overflow-y-auto np-apple-scroll min-h-0">
          {episodes.length === 0 ? (
            <p className="col-span-2 font-body text-body-md text-dark-on-surface-variant">
              No episodes are listed for this season.
            </p>
          ) : null}
          {episodes.map((ep, idx) => {
            const number = ep.number ?? ep.episodeNumber;
            const active = number === currentEpisodeNumber;
            const watched = watchedSet.has(number);
            return (
              <motion.button
                key={`${ep.seasonNumber ?? "s"}-${number}`}
                type="button"
                initial={{ opacity: 0, y: 18, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ ...LIQUID_SPRING, delay: Math.min(idx, 10) * 0.05 }}
                whileHover={{ y: -4, scale: 1.02 }}
                whileTap={{ scale: 0.975 }}
                onClick={() => onSelectEpisode?.(number)}
                className={`liquid-glass rounded-xl p-gutter-md text-left flex flex-col gap-gutter-sm cursor-pointer ${
                  active ? "ring-2 ring-dark-on-surface" : ""
                }`}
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
                      className="absolute top-2.5 left-2.5 px-gutter-sm py-0.5 rounded-full bg-dark-surface-container-lowest/85 font-label text-label-sm text-dark-on-surface"
                    >
                      Now Playing
                    </motion.div>
                  ) : null}
                  {watched && !active ? (
                    <div className="absolute top-2.5 right-2.5 w-6 h-6 rounded-full bg-dark-surface-container-lowest/85 flex items-center justify-center text-dark-on-surface">
                      <Check size={14} aria-hidden="true" />
                    </div>
                  ) : null}
                </div>
                <div className="flex items-center justify-between gap-2">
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
