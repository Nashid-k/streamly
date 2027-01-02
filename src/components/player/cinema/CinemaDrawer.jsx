import { motion } from "framer-motion";
import { CinemaImage } from "../apple/CinemaImage";

const EASE = [0.22, 1, 0.36, 1];

function fmt(seconds) {
  const s = Math.max(0, Math.floor(Number(seconds) || 0));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export function CinemaDrawer({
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
  const heading = infoHeading || (isSeries ? "About This Episode" : "About This Movie");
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
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 12 }}
      transition={{ duration: 0.22, ease: EASE }}
      className="sc-drawer"
      data-player-control-surface="true"
    >
      {activeTab === "info" ? (
        <div role="tabpanel" className="sc-drawer-grid">
          <div>
            <div style={{ display: "flex", alignItems: "baseline", gap: 12, flexWrap: "wrap" }}>
              <h2 className="sc-drawer-title">{heading}</h2>
              {infoMeta ? <span className="sc-drawer-meta">{infoMeta}</span> : null}
            </div>
            <p className="sc-drawer-synopsis">
              {synopsis || "No synopsis is available for this title yet."}
            </p>
            <div className="sc-drawer-actions">
              <button type="button" onClick={onRestart} className="sc-action-btn">
                Start from Beginning
              </button>
              {showEpisodeNav ? (
                <>
                  <button type="button" disabled={prevDisabled} onClick={onPrevEpisode} className="sc-action-btn">
                    Previous Episode
                  </button>
                  <button type="button" disabled={nextDisabled} onClick={onNextEpisode} className="sc-action-btn">
                    Next Episode
                  </button>
                </>
              ) : null}
            </div>
          </div>

          {nextEpisode ? (
            <button type="button" onClick={() => onSelectNextEpisode?.(nextEpisode.id)} className="sc-next-inline">
              <CinemaImage
                src={nextEpisode.thumbnailUrl}
                alt={nextEpisode.title}
                fallbackTitle={nextEpisode.title}
                className="w-24 aspect-video object-cover rounded shrink-0"
              />
              <div style={{ minWidth: 0 }}>
                <span className="sc-ep-label block">{nextEpisode.label}</span>
                <span className="sc-ep-title block">{nextEpisode.title}</span>
              </div>
            </button>
          ) : null}
        </div>
      ) : (
        <div role="tabpanel" className="sc-ep-rail sc-scroll">
          {items.length === 0 ? (
            <p className="sc-popup-empty">
              {isSeries ? "No episodes are available for this season." : "No chapters were detected for this title."}
            </p>
          ) : (
            items.map((item) => (
              <button
                key={item.key}
                type="button"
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
                    className="w-full h-full object-cover"
                  />
                  {item.progress > 0 ? (
                    <div
                      style={{
                        position: "absolute",
                        inset: "auto 0 0 0",
                        height: 3,
                        background: "rgba(255,255,255,0.2)",
                      }}
                    >
                      <div style={{ width: `${item.progress}%`, height: "100%", background: "#ff4d2e" }} />
                    </div>
                  ) : null}
                </div>
                <span className="sc-ep-label">{item.meta}</span>
                <span className="sc-ep-title">{item.title}</span>
              </button>
            ))
          )}
        </div>
      )}
    </motion.div>
  );
}

export default CinemaDrawer;
