import React, { useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronLeft, ChevronRight, Film, Play, X } from "lucide-react";
import {
  modalBackdropVariants,
  modalPanelVariants,
} from "../../design-system/motion";

export function TrailerModal({
  open,
  title,
  videos = [],
  activeVideoKey,
  onSelectVideo,
  onClose,
}) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const activeVideo =
    videos.find((v) => v.key === activeVideoKey) ||
    (activeVideoKey
      ? { key: activeVideoKey, name: "Official Trailer", type: "Trailer" }
      : videos[0] || null);

  return (
    <AnimatePresence>
      {open && activeVideo?.key && (
        <motion.div
          className="st-modal-backdrop"
          variants={modalBackdropVariants}
          initial="hidden"
          animate="visible"
          exit="exit"
          onClick={onClose}
        >
          <motion.div
            className="st-td-video-modal"
            variants={modalPanelVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label={`${title} video player`}
          >
            <div className="st-td-video-head">
              <div className="st-td-video-head-meta">
                <span className="st-td-video-tag">
                  <Film size={12} aria-hidden="true" />
                  {activeVideo.type || "Trailer"}
                </span>
                <span className="st-td-video-title">
                  {activeVideo.name || `${title} — Official Trailer`}
                </span>
              </div>
              <button
                type="button"
                className="st-icon-btn st-icon-btn-bordered"
                aria-label="Close trailer"
                onClick={onClose}
              >
                <X size={16} />
              </button>
            </div>

            <div className="st-trailer-frame">
              <iframe
                key={activeVideo.key}
                src={`https://www.youtube.com/embed/${activeVideo.key}?autoplay=1&rel=0&modestbranding=1`}
                title={`${title} — ${activeVideo.name || "Trailer"}`}
                allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                allowFullScreen
              />
            </div>

            {videos.length > 1 && (
              <div className="st-td-video-strip st-no-scrollbar" role="list">
                {videos.map((v) => {
                  const isActive = v.key === activeVideo.key;
                  return (
                    <button
                      key={v.key}
                      type="button"
                      role="listitem"
                      className={`st-td-video-pill${isActive ? " is-active" : ""}`}
                      onClick={() => onSelectVideo?.(v.key)}
                    >
                      <span className="st-td-video-pill-thumb">
                        <img src={v.thumbUrl} alt="" loading="lazy" />
                        <span className="st-td-video-pill-play" aria-hidden="true">
                          <Play size={10} fill="currentColor" />
                        </span>
                      </span>
                      <span className="st-td-video-pill-copy">
                        <span className="st-td-video-pill-type">{v.type}</span>
                        <span className="st-td-video-pill-name">{v.name}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function GalleryLightbox({
  images = [],
  activeIndex,
  title,
  onChangeIndex,
  onClose,
}) {
  const isOpen = activeIndex !== null && activeIndex >= 0 && activeIndex < images.length;
  const current = isOpen ? images[activeIndex] : null;

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") onClose?.();
      else if (e.key === "ArrowRight") {
        onChangeIndex?.((activeIndex + 1) % images.length);
      } else if (e.key === "ArrowLeft") {
        onChangeIndex?.((activeIndex - 1 + images.length) % images.length);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, activeIndex, images.length, onChangeIndex, onClose]);

  return (
    <AnimatePresence>
      {isOpen && current && (
        <motion.div
          className="st-modal-backdrop st-td-lightbox-backdrop"
          variants={modalBackdropVariants}
          initial="hidden"
          animate="visible"
          exit="exit"
          onClick={onClose}
        >
          <motion.div
            className="st-td-lightbox"
            variants={modalPanelVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label={`${title} still ${activeIndex + 1} of ${images.length}`}
          >
            <div className="st-td-lightbox-head">
              <div className="st-td-lightbox-meta">
                <span className="st-mono st-td-lightbox-count">
                  {String(activeIndex + 1).padStart(2, "0")} / {String(images.length).padStart(2, "0")}
                </span>
                {current.width > 0 && current.height > 0 && (
                  <span className="st-mono st-td-lightbox-res">
                    {current.width} × {current.height}
                  </span>
                )}
              </div>
              <button
                type="button"
                className="st-icon-btn st-icon-btn-bordered"
                aria-label="Close gallery"
                onClick={onClose}
              >
                <X size={16} />
              </button>
            </div>

            <div className="st-td-lightbox-stage">
              {images.length > 1 && (
                <button
                  type="button"
                  className="st-td-lightbox-nav st-td-lightbox-nav--prev"
                  aria-label="Previous image"
                  onClick={() => onChangeIndex?.((activeIndex - 1 + images.length) % images.length)}
                >
                  <ChevronLeft size={20} />
                </button>
              )}

              <AnimatePresence mode="wait">
                <motion.img
                  key={current.path || current.url}
                  src={current.fullUrl || current.url}
                  alt={`${title} still ${activeIndex + 1}`}
                  className="st-td-lightbox-img"
                  initial={{ opacity: 0, scale: 0.98 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.98 }}
                  transition={{ duration: 0.22 }}
                />
              </AnimatePresence>

              {images.length > 1 && (
                <button
                  type="button"
                  className="st-td-lightbox-nav st-td-lightbox-nav--next"
                  aria-label="Next image"
                  onClick={() => onChangeIndex?.((activeIndex + 1) % images.length)}
                >
                  <ChevronRight size={20} />
                </button>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
