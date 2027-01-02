import { AnimatePresence, motion } from "framer-motion";
import { Check, ChevronLeft, Cloud } from "lucide-react";
import {
  BUTTON_LIQUID_SPRING,
  PILL_GLIDE_SPRING,
  dropdownSurfaceVariants,
  liquidButtonMotion,
} from "./motion";

/* Top bar: floating Back orb on the left (plus title in embed mode where the
   bottom transport is hidden), mode pill + Cloud server/mirror orb on the right. */
export function TopBar({
  title,
  subtitle,
  showTopTitle = false,
  cloudMenuOpen,
  onToggleCloudMenu,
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
  return (
    <div className="ap-topbar">
      <div className="ap-topbar-left">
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
          className={`tv-focus liquid-glass ap-orb-btn ap-orb-btn--sm pointer-events-auto ${
            focusedId === "back" ? "is-focused" : ""
          }`}
        >
          <ChevronLeft size={22} aria-hidden="true" />
        </motion.button>

        {showTopTitle && title ? (
          <div className="pointer-events-none select-none max-w-[46vw] min-w-0">
            {subtitle ? (
              <p className="font-label text-label-sm text-dark-on-surface-variant truncate">
                {subtitle}
              </p>
            ) : null}
            <h1 className="font-headline text-title-md text-dark-on-surface truncate drop-shadow-lg">
              {title}
            </h1>
          </div>
        ) : null}
      </div>

      <div data-player-control-surface="true" className="ap-topbar-right">
        <div className="ap-topbar-actions">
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
              className="tv-focus liquid-glass ap-mode-pill font-label text-label-sm"
            >
              {playerMode === "embed" ? "Embed" : "Streamly"}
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
            className={`tv-focus liquid-glass ap-orb-btn ap-orb-btn--sm ${
              focusedId === "cloud" || cloudMenuOpen ? "is-focused" : ""
            }`}
          >
            <motion.span
              animate={{ scale: cloudMenuOpen ? 1.08 : 1 }}
              transition={BUTTON_LIQUID_SPRING}
              className="flex items-center justify-center"
            >
              <Cloud size={22} aria-hidden="true" />
            </motion.span>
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
              className="liquid-glass ap-cloud-menu"
            >
              <div className="ap-cloud-header">
                <span className="font-label text-label-sm text-dark-on-surface-variant truncate">
                  {cloudBusy
                    ? "Switching backend…"
                    : subserverHeading || "Backends"}
                </span>
              </div>

              <div className="ap-cloud-list np-apple-scroll">
                {subservers.length > 0 ? (
                  <div className="glass-track ap-track-group">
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
                          initial={{ opacity: 0, x: 8 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ ...BUTTON_LIQUID_SPRING, delay: Math.min(idx, 8) * 0.02 }}
                          whileHover={isDisabled ? undefined : { x: sub.selected ? 0 : 2 }}
                          whileTap={isDisabled ? undefined : { scale: 0.97 }}
                          onClick={() => onPickSubserver?.(sub.key)}
                          className={`ap-option-row font-label text-label-sm ${
                            isDisabled ? "opacity-45 cursor-not-allowed" : "cursor-pointer"
                          } ${sub.selected ? "ap-option-row--selected" : "ap-option-row--idle"}`}
                        >
                          {sub.selected ? (
                            <motion.span
                              layoutId="apple-subserver-active-pill"
                              transition={PILL_GLIDE_SPRING}
                              className="ap-option-pill"
                            />
                          ) : null}
                          <span className="relative z-10 min-w-0 truncate text-left">
                            {sub.label}
                          </span>
                          <span className="ap-option-meta">
                            {sub.tag ? (
                              <span className="ap-option-sub truncate">{sub.tag}</span>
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
                  <p className="ap-popup-empty font-label text-label-sm">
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
