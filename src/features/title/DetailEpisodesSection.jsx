import React, { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { CheckCircle2, Clock, LayoutGrid, List, Play, Star } from "lucide-react";
import {
  EASE_EDITORIAL,
  SPRING_SNAPPY,
  TAP_BUTTON,
  fadeUpItem,
  staggerFast,
} from "../../design-system/motion";

function formatShortDate(iso) {
  if (!iso) return "";
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

function formatTotalRuntime(minutes) {
  if (!minutes || minutes <= 0) return "";
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

export function DetailEpisodesSection({
  seasons = [],
  selectedSeason,
  onSelectSeason,
  episodes = [],
  episodesLoading = false,
  backdropUrl = "",
  watchedEntry = null,
  onPlayEpisode,
}) {
  const [layout, setLayout] = useState("grid");

  const watchedSet = useMemo(() => {
    const map = watchedEntry?.watchedEpisodes;
    const list = map?.[String(selectedSeason)] || map?.[selectedSeason] || [];
    return new Set(Array.isArray(list) ? list.map(Number) : []);
  }, [watchedEntry?.watchedEpisodes, selectedSeason]);

  const activeSeasonMeta = useMemo(
    () => seasons.find((s) => s.seasonNumber === selectedSeason) || null,
    [seasons, selectedSeason],
  );

  const totalSeasonMins = useMemo(
    () => episodes.reduce((acc, ep) => acc + (Number(ep.runtimeMinutes || ep.runtime) || 0), 0),
    [episodes],
  );

  const nowTs = Date.now();

  if (!seasons.length) return null;

  return (
    <motion.section
      id="td-episodes"
      className="st-td-section"
      aria-label="Episodes"
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: EASE_EDITORIAL }}
    >
      <div className="st-td-section-head">
        <div>
          <span className="st-td-eyebrow">Series Guide</span>
          <h2 className="st-td-section-title">
            {activeSeasonMeta?.name || `Season ${selectedSeason}`}
          </h2>
          <p className="st-td-section-sub">
            {episodes.length || activeSeasonMeta?.episodeCount || 0} episodes
            {totalSeasonMins > 0 ? ` · ${formatTotalRuntime(totalSeasonMins)} total` : ""}
            {watchedSet.size > 0 ? ` · ${watchedSet.size} watched` : ""}
          </p>
        </div>

        <div className="st-td-ep-controls">
          <div className="st-td-view-toggle" role="group" aria-label="Episode layout">
            <button
              type="button"
              className={`st-td-view-btn${layout === "grid" ? " is-active" : ""}`}
              aria-label="Grid view"
              aria-pressed={layout === "grid"}
              onClick={() => setLayout("grid")}
            >
              <LayoutGrid size={14} />
            </button>
            <button
              type="button"
              className={`st-td-view-btn${layout === "list" ? " is-active" : ""}`}
              aria-label="List view"
              aria-pressed={layout === "list"}
              onClick={() => setLayout("list")}
            >
              <List size={14} />
            </button>
          </div>
        </div>
      </div>

      {/* Season Selector Strip */}
      <div className="st-td-season-bar st-no-scrollbar" role="tablist" aria-label="Seasons">
        {seasons.map((season) => {
          const active = selectedSeason === season.seasonNumber;
          return (
            <button
              key={season.seasonNumber}
              type="button"
              role="tab"
              aria-selected={active}
              className={`st-td-season-pill${active ? " is-active" : ""}`}
              onClick={() => onSelectSeason?.(season.seasonNumber)}
            >
              {active && (
                <motion.span
                  layoutId="st-td-season-pill-bg"
                  transition={SPRING_SNAPPY}
                  className="st-td-season-pill-bg"
                />
              )}
              <span className="st-td-season-pill-label">
                {season.name || `Season ${season.seasonNumber}`}
              </span>
              {season.episodeCount > 0 && (
                <span className="st-td-season-pill-count st-mono">
                  {season.episodeCount}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {episodesLoading ? (
        <div className={layout === "list" ? "st-td-ep-list" : "st-td-ep-grid"}>
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div
              key={i}
              className="st-skel"
              style={{
                height: layout === "list" ? 116 : 240,
                borderRadius: 12,
              }}
            />
          ))}
        </div>
      ) : episodes.length === 0 ? (
        <div className="st-td-empty-card">
          <Clock size={20} />
          <p>No episode details available for this season yet.</p>
        </div>
      ) : (
        <motion.div
          key={`${selectedSeason}-${layout}`}
          className={layout === "list" ? "st-td-ep-list" : "st-td-ep-grid"}
          variants={staggerFast}
          initial="hidden"
          animate="show"
        >
          {episodes.map((ep) => {
            const epRuntime = ep.runtimeMinutes || ep.runtime;
            const airTs = ep.airDate ? new Date(`${ep.airDate}T00:00:00`).getTime() : 0;
            const isUnaired = airTs > nowTs;
            const isWatched = watchedSet.has(Number(ep.episodeNumber));
            const isResume =
              watchedEntry &&
              Number(watchedEntry.savedSeason) === Number(selectedSeason) &&
              Number(watchedEntry.savedEpisode) === Number(ep.episodeNumber) &&
              Number(watchedEntry.timestamp) > 0;
            const resumeRatio =
              isResume && epRuntime > 0
                ? Math.min(96, Math.max(4, (Number(watchedEntry.timestamp) / (epRuntime * 60)) * 100))
                : isResume
                  ? 35
                  : 0;

            return (
              <motion.button
                key={ep.episodeNumber}
                type="button"
                variants={fadeUpItem}
                whileHover={isUnaired ? undefined : { y: -2 }}
                whileTap={isUnaired ? undefined : TAP_BUTTON}
                disabled={isUnaired}
                className={`st-td-ep-card st-td-ep-card--${layout}${isResume ? " is-resume" : ""}${isUnaired ? " is-unaired" : ""}`}
                onClick={() => !isUnaired && onPlayEpisode?.(ep)}
              >
                <div className="st-td-ep-thumb">
                  {ep.stillUrl || backdropUrl ? (
                    <img src={ep.stillUrl || backdropUrl} alt="" loading="lazy" />
                  ) : (
                    <div className="st-td-ep-thumb-fallback st-mono">
                      E{String(ep.episodeNumber).padStart(2, "0")}
                    </div>
                  )}
                  <span className="st-td-ep-num-badge st-mono">
                    {String(ep.episodeNumber).padStart(2, "0")}
                  </span>
                  {isWatched && (
                    <span className="st-td-ep-watched-badge" title="Watched">
                      <CheckCircle2 size={13} />
                    </span>
                  )}
                  {!isUnaired && (
                    <span className="st-td-ep-play-overlay" aria-hidden="true">
                      <span className="st-td-ep-play-circle">
                        <Play size={14} fill="currentColor" />
                      </span>
                    </span>
                  )}
                  {resumeRatio > 0 && (
                    <span className="st-td-ep-progress-track">
                      <span
                        className="st-td-ep-progress-fill"
                        style={{ width: `${resumeRatio}%` }}
                      />
                    </span>
                  )}
                </div>

                <div className="st-td-ep-body">
                  <div className="st-td-ep-meta">
                    <span className="st-mono st-td-ep-label">
                      S{String(selectedSeason).padStart(2, "0")}E
                      {String(ep.episodeNumber).padStart(2, "0")}
                    </span>
                    {epRuntime > 0 && (
                      <span className="st-mono st-td-ep-dot-meta">{epRuntime}m</span>
                    )}
                    {ep.airDate && (
                      <span className="st-td-ep-dot-meta">{formatShortDate(ep.airDate)}</span>
                    )}
                    {isUnaired && <span className="st-td-ep-upcoming-pill">Upcoming</span>}
                    {isResume && !isUnaired && (
                      <span className="st-td-ep-resume-pill">Continue</span>
                    )}
                    {ep.voteAverage > 0 && (
                      <span className="st-td-ep-rating st-mono">
                        <Star size={10} fill="currentColor" />
                        {ep.voteAverage.toFixed(1)}
                      </span>
                    )}
                  </div>
                  <h3 className="st-td-ep-name">{ep.name || `Episode ${ep.episodeNumber}`}</h3>
                  {ep.overview && <p className="st-td-ep-desc">{ep.overview}</p>}
                </div>
              </motion.button>
            );
          })}
        </motion.div>
      )}
    </motion.section>
  );
}
