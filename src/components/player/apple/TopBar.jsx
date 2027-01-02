import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, Check, Cloud, Keyboard } from "lucide-react";
import {
  BUTTON_LIQUID_SPRING,
  PILL_GLIDE_SPRING,
  dropdownSurfaceVariants,
  liquidButtonMotion,
} from "./motion";

/* Studio v3 top header bar:
 * Left: Crisp back control, title/episode hierarchy & live telemetry badges.
 * Right: Mode switcher, Keyboard shortcuts trigger & Server/Backend selector.
 */
export function TopBar({
  title,
  subtitle,
  showTopTitle = false,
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
  focusedId,
  onFocusId,
  onToggleMode,
  playerMode,
}) {
  const backendOwner = subserverHeading
    ? subserverHeading.replace(/\s*·\s*Backends$/i, "")
    : "this server";

  const hasBadges = Boolean(qualityLabel || audioLabel || activeSourceLabel);

  return (
    <div className="ap-topbar st-topbar">
      <div className="ap-topbar-left st-topbar-left">
        <motion.button
          type="button"
          data-focus-id="back"
          data-player-control-surface="true"
          onClick={() => {
            onFocusId?.("");
            onBack();
          }}
          aria-label="Back"
          {...liquidButtonMotion}
          className={`tv-focus st-back-btn pointer-events-auto ${
            focusedId === "back" ? "is-focused" : ""
          }`}
        >
          <ArrowLeft size={17} aria-hidden="true" />
          <span className="st-back-label">Back</span>
        </motion.button>

        {title ? (
          <div className={`st-topbar-meta pointer-events-none select-none ${showTopTitle ? "is-embed" : ""}`}>
            <div className="st-topbar-title-line">
              {subtitle ? (
                <span className="st-topbar-ep">{subtitle}</span>
              ) : null}
              <h1 className="st-topbar-title truncate">{title}</h1>
            </div>
            {hasBadges ? (
              <div className="st-topbar-badges">
                {qualityLabel ? (
                  <span className="st-tel-badge st-tel-badge--accent">{qualityLabel}</span>
                ) : null}
                {audioLabel ? (
                  <span className="st-tel-badge">{audioLabel}</span>
                ) : null}
                {activeSourceLabel ? (
                  <span className="st-tel-badge st-tel-badge--muted">SRC · {activeSourceLabel}</span>
                ) : null}
              </div>
            ) : null}
          </div>
        ) : null}
      </div>

      <div data-player-control-surface="true" className="ap-topbar-right st-topbar-right">
        <div className="ap-topbar-actions st-topbar-actions">
          {typeof onToggleMode === "function" ? (
            <motion.button
              type="button"
              data-focus-id="mode"
              onClick={() => {
                onFocusId?.("");
                onToggleMode();
              }}
              aria-label="Switch player mode"
              {...liquidButtonMotion}
              className="tv-focus st-mode-chip"
            >
              <span
                className={`st-mode-dot ${playerMode === "embed" ? "is-embed" : "is-native"}`}
                aria-hidden="true"
              />
              <span>{playerMode === "embed" ? "Embed" : "Streamly"}</span>
            </motion.button>
          ) : null}

          {typeof onToggleShortcuts === "function" ? (
            <motion.button
              type="button"
              data-focus-id="shortcuts"
              onClick={() => {
                onFocusId?.("");
                onToggleShortcuts();
              }}
              aria-label="Keyboard shortcuts"
              aria-pressed={shortcutsOpen}
              {...liquidButtonMotion}
              className={`tv-focus st-icon-btn ${shortcutsOpen ? "is-focused" : ""}`}
            >
              <Keyboard size={17} aria-hidden="true" />
            </motion.button>
          ) : null}

          <motion.button
            type="button"
            data-focus-id="cloud"
            onClick={() => {
              onFocusId?.("");
              onToggleCloudMenu();
            }}
            aria-label="Servers"
            aria-expanded={cloudMenuOpen}
            {...liquidButtonMotion}
            className={`tv-focus st-server-btn ${
              focusedId === "cloud" || cloudMenuOpen ? "is-focused" : ""
            }`}
          >
            <Cloud size={16} aria-hidden="true" />
            <span className="st-server-btn-label">Servers</span>
            <span
              className={`st-live-dot ${cloudBusy ? "is-busy" : ""}`}
              aria-hidden="true"
            />
          </motion.button>
        </div>

        <AnimatePresence>
          {cloudMenuOpen ? (
            <motion.div
              key="cloud-servers-menu"
              role="menu"
              aria-label="Player servers"
              variants={dropdownSurfaceVariants}
              initial="initial"
              animate="animate"
              exit="exit"
              style={{ transformOrigin: "top right" }}
              className="ap-cloud-menu st-cloud-menu"
            >
              <div className="ap-cloud-header st-cloud-header">
                <span className="truncate">
                  {cloudBusy
                    ? "Switching backend…"
                    : subserverHeading || "Backends"}
                </span>
                {cloudBusy ? (
                  <span className="ap-cloud-spinner" aria-hidden="true" />
                ) : null}
              </div>

              <div className="ap-cloud-list st-cloud-list np-apple-scroll">
                {subservers.length > 0 ? (
                  <div className="ap-track-group st-track-group">
                    {subservers.map((sub, idx) => {
                      const isDisabled = sub.available === false || sub.probing;
                      const dotClass =
                        sub.available === true
                          ? "ap-cloud-dot--on"
                          : sub.available === false
                            ? "ap-cloud-dot--off"
                            : "ap-cloud-dot--unknown";
                      return (
                        <motion.button
                          key={sub.key}
                          type="button"
                          role="menuitemradio"
                          aria-checked={sub.selected}
                          disabled={isDisabled}
                          initial={{ opacity: 0, x: 6 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ ...BUTTON_LIQUID_SPRING, delay: Math.min(idx, 8) * 0.02 }}
                          whileHover={isDisabled ? undefined : { x: sub.selected ? 0 : 2 }}
                          whileTap={isDisabled ? undefined : { scale: 0.98 }}
                          onClick={() => onPickSubserver?.(sub.key)}
                          className={`ap-option-row st-option-row ${
                            isDisabled ? "opacity-45 cursor-not-allowed" : "cursor-pointer"
                          } ${sub.selected ? "ap-option-row--selected is-selected" : "ap-option-row--idle"}`}
                        >
                          {sub.selected ? (
                            <motion.span
                              layoutId="apple-subserver-active-pill"
                              transition={PILL_GLIDE_SPRING}
                              className="ap-option-pill st-option-pill"
                            />
                          ) : null}
                          <span className="relative z-10 min-w-0 truncate text-left font-medium">
                            {sub.label}
                          </span>
                          <span className="ap-option-meta st-option-meta">
                            {sub.tag ? (
                              <span className="ap-option-sub st-option-sub truncate">{sub.tag}</span>
                            ) : null}
                            {sub.probing ? (
                              <span className="ap-cloud-spinner" aria-hidden="true" />
                            ) : sub.selected ? (
                              <Check size={14} aria-hidden="true" />
                            ) : (
                              <span className={`ap-cloud-dot ${dotClass}`} aria-hidden="true" />
                            )}
                          </span>
                        </motion.button>
                      );
                    })}
                  </div>
                ) : (
                  <p className="ap-popup-empty st-popup-empty">
                    No backends available for {backendOwner}.
                  </p>
                )}
              </div>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>
    </div>
  );
}

export default TopBar;
