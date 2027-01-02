import { AnimatePresence, motion } from "framer-motion";
import { IconBack, IconCheck, IconKeyboard, IconServer } from "./icons";

const MENU_SPRING = { type: "spring", stiffness: 420, damping: 32, mass: 0.8 };
const EASE = [0.22, 1, 0.36, 1];

export function CinemaTopBar({
  title,
  subtitle,
  qualityLabel = "",
  audioLabel = "",
  activeSourceLabel = "",
  cloudMenuOpen,
  onToggleCloudMenu,
  onToggleShortcuts,
  shortcutsOpen = false,
  subservers = [],
  subserverHeading = "",
  onPickSubserver,
  onBack,
  cloudBusy = false,
  isPlaying = false,
  onToggleMode,
  playerMode,
}) {
  const backendOwner = subserverHeading
    ? subserverHeading.replace(/\s*·\s*Backends$/i, "")
    : "this server";

  const activeSubserver = subservers.find((s) => s.selected) || null;
  const statusLabel = cloudBusy
    ? "Switching"
    : isPlaying
      ? "Playing now"
      : "Selected";
  const isLiveNow = isPlaying && !cloudBusy;

  const hasSpecs = Boolean(qualityLabel || audioLabel || activeSourceLabel);

  return (
    <header className="sc-topbar">
      <div className="sc-topbar-left">
        <motion.button
          type="button"
          data-player-control-surface="true"
          whileHover={{ x: -2 }}
          whileTap={{ scale: 0.95 }}
          transition={{ duration: 0.14, ease: EASE }}
          onClick={onBack}
          aria-label="Back"
          className="sc-back-btn"
        >
          <IconBack size={17} />
          <span className="sc-back-label">Back</span>
        </motion.button>

        {title ? (
          <>
            <span className="sc-header-divider" aria-hidden="true" />
            <div className="sc-header-meta">
              <div className="sc-header-title-row">
                {subtitle ? (
                  <span className="sc-header-eyebrow">{subtitle}</span>
                ) : null}
                <h1 className="sc-header-title">{title}</h1>
              </div>
              {hasSpecs ? (
                <div className="sc-header-specs">
                  {qualityLabel ? (
                    <span className="sc-spec-tag sc-spec-tag--accent">{qualityLabel}</span>
                  ) : null}
                  {audioLabel ? (
                    <span className="sc-spec-tag">{audioLabel}</span>
                  ) : null}
                  {activeSourceLabel ? (
                    <span className="sc-spec-tag">SRC · {activeSourceLabel}</span>
                  ) : null}
                </div>
              ) : null}
            </div>
          </>
        ) : null}
      </div>

      <div className="sc-topbar-right" data-player-control-surface="true">
        <div className="sc-top-rail">
          {typeof onToggleMode === "function" ? (
            <motion.button
              type="button"
              whileTap={{ scale: 0.95 }}
              onClick={onToggleMode}
              aria-label="Switch player mode"
              className="sc-rail-btn"
            >
              <span
                className={`sc-live-dot ${playerMode === "embed" ? "is-embed" : ""}`}
                aria-hidden="true"
              />
              <span>{playerMode === "embed" ? "Embed" : "Streamly"}</span>
            </motion.button>
          ) : null}

          {typeof onToggleShortcuts === "function" ? (
            <motion.button
              type="button"
              whileTap={{ scale: 0.93 }}
              onClick={onToggleShortcuts}
              aria-label="Keyboard shortcuts"
              aria-pressed={shortcutsOpen}
              className={`sc-rail-btn sc-rail-btn--icon ${shortcutsOpen ? "is-active" : ""}`}
            >
              <IconKeyboard size={17} />
            </motion.button>
          ) : null}

          <motion.button
            type="button"
            whileTap={{ scale: 0.95 }}
            onClick={onToggleCloudMenu}
            aria-label="Servers"
            aria-expanded={cloudMenuOpen}
            className={`sc-rail-btn ${cloudMenuOpen ? "is-active" : ""}`}
          >
            <IconServer size={16} />
            <span>Servers</span>
            <span
              className={`sc-live-dot ${cloudBusy ? "is-busy" : ""}`}
              aria-hidden="true"
            />
          </motion.button>
        </div>

        <AnimatePresence>
          {cloudMenuOpen ? (
            <motion.div
              key="sc-server-menu"
              role="menu"
              aria-label="Player servers"
              initial={{ opacity: 0, y: -10, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.96 }}
              transition={MENU_SPRING}
              style={{ transformOrigin: "top right" }}
              className="sc-server-menu"
            >
              <div className="sc-menu-head">
                <span className="truncate">
                  {cloudBusy ? "Switching backend…" : subserverHeading || "Backends"}
                </span>
                {cloudBusy ? <span className="sc-spinner sc-spinner--sm" aria-hidden="true" /> : null}
              </div>

              {activeSourceLabel || activeSubserver ? (
                <div className={`sc-now-playing ${isLiveNow || cloudBusy ? "" : "is-paused"}`}>
                  <span className="sc-now-playing-left">
                    <span
                      className={`sc-live-dot ${cloudBusy ? "is-busy" : ""}`}
                      aria-hidden="true"
                      style={
                        !isLiveNow && !cloudBusy
                          ? { background: "rgba(255,255,255,0.4)", boxShadow: "none" }
                          : undefined
                      }
                    />
                    <span className="sc-now-playing-label">{statusLabel}</span>
                  </span>
                  <span className="sc-now-playing-name truncate">
                    {activeSourceLabel || backendOwner}
                  </span>
                </div>
              ) : null}

              <div className="sc-menu-list sc-scroll">
                {subservers.length > 0 ? (
                  subservers.map((sub, idx) => {
                    const isDisabled = sub.available === false || sub.probing;
                    const dotClass =
                      sub.available === true
                        ? "sc-dot--on"
                        : sub.available === false
                          ? "sc-dot--off"
                          : "sc-dot--unknown";
                    return (
                      <motion.button
                        key={sub.key}
                        type="button"
                        role="menuitemradio"
                        aria-checked={sub.selected}
                        aria-current={sub.selected ? "true" : undefined}
                        disabled={isDisabled}
                        initial={{ opacity: 0, x: 8 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ duration: 0.16, delay: Math.min(idx * 0.03, 0.18), ease: EASE }}
                        whileTap={isDisabled ? undefined : { scale: 0.98 }}
                        onClick={() => onPickSubserver?.(sub.key)}
                        className={`sc-option-row ${sub.selected ? "is-selected" : ""}`}
                      >
                        <span className="sc-option-main">
                          <span className="truncate">{sub.label}</span>
                          {sub.tag ? (
                            <span className="sc-option-desc truncate">{sub.tag}</span>
                          ) : null}
                        </span>
                        <span className="sc-option-meta">
                          {sub.probing ? (
                            <span className="sc-spinner sc-spinner--sm" aria-hidden="true" />
                          ) : sub.selected ? (
                            <span className={`sc-now-badge ${isLiveNow || cloudBusy ? "" : "is-paused"}`}>
                              {isLiveNow ? (
                                <span className="sc-eq" aria-hidden="true">
                                  <i />
                                  <i />
                                  <i />
                                </span>
                              ) : (
                                <IconCheck size={11} />
                              )}
                              <span>{cloudBusy ? "Loading" : isPlaying ? "Playing" : "Active"}</span>
                            </span>
                          ) : (
                            <span className={`sc-dot ${dotClass}`} aria-hidden="true" />
                          )}
                        </span>
                      </motion.button>
                    );
                  })
                ) : (
                  <p className="sc-popup-empty">
                    No backends available for {backendOwner}.
                  </p>
                )}
              </div>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>
    </header>
  );
}

export default CinemaTopBar;
