import { AnimatePresence, motion } from "framer-motion";
import { Check, ChevronLeft, Cloud } from "lucide-react";
import {
  BUTTON_LIQUID_SPRING,
  PILL_GLIDE_SPRING,
  dropdownSurfaceVariants,
  liquidButtonMotion,
} from "./motion";

/* Top bar: bare back orb on the left, cloud server orb on the right. The cloud
   menu lists the real player servers (orderedSources) instead of the demo's
   subserver names. */
export function TopBar({
  title,
  subtitle,
  cloudMenuOpen,
  onToggleCloudMenu,
  servers = [],
  activeServerKey,
  onPickServer,
  onBack,
  cloudBusy = false,
  focusedId,
  onFocusId,
  onToggleMode,
  playerMode,
}) {
  return (
    <div className="absolute top-section inset-x-section z-40 flex items-start justify-between pointer-events-none">
      <div className="flex items-center gap-gutter-md">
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
          className={`tv-focus liquid-glass pointer-events-auto w-11 h-11 rounded-full flex items-center justify-center text-dark-on-surface cursor-pointer ${
            focusedId === "back" ? "is-focused" : ""
          }`}
        >
          <ChevronLeft size={22} aria-hidden="true" />
        </motion.button>

        {title ? (
          <div className="pointer-events-none select-none max-w-[46vw]">
            <p className="font-label text-label-sm text-dark-on-surface-variant truncate">
              {subtitle || ""}
            </p>
            <h1 className="font-headline text-title-md text-dark-on-surface truncate drop-shadow-lg">
              {title}
            </h1>
          </div>
        ) : null}
      </div>

      <div
        data-player-control-surface="true"
        className="relative flex flex-col items-end gap-gutter-xs pointer-events-auto"
      >
        <div className="flex items-center gap-gutter-sm">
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
              className="tv-focus liquid-glass h-11 px-gutter-md rounded-full flex items-center font-label text-label-sm text-dark-on-surface cursor-pointer"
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
            className={`tv-focus liquid-glass w-11 h-11 rounded-full flex items-center justify-center cursor-pointer ${
              focusedId === "cloud" || cloudMenuOpen ? "is-focused" : "text-dark-on-surface"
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
          {cloudMenuOpen && servers.length > 0 ? (
            <motion.div
              key="cloud-servers-menu"
              role="menu"
              aria-label="Player servers"
              variants={dropdownSurfaceVariants}
              initial="initial"
              animate="animate"
              exit="exit"
              style={{ transformOrigin: "top right" }}
              className="liquid-glass w-60 rounded-xl p-gutter-md flex flex-col gap-1.5"
            >
              <span className="font-label text-label-sm text-dark-on-surface-variant px-1">
                {cloudBusy ? "Switching server…" : "Stream servers"}
              </span>
              <div className="glass-track p-1 rounded-lg flex flex-col gap-0.5">
                {servers.map((srv, idx) => {
                  const isSelected = srv.key === activeServerKey;
                  return (
                    <motion.button
                      key={srv.key}
                      type="button"
                      role="menuitemradio"
                      aria-checked={isSelected}
                      initial={{ opacity: 0, x: 8 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ ...BUTTON_LIQUID_SPRING, delay: idx * 0.025 }}
                      whileHover={{ x: isSelected ? 0 : 2 }}
                      whileTap={{ scale: 0.97 }}
                      onClick={() => onPickServer?.(srv.key)}
                      className={`relative w-full px-gutter-sm py-1.5 rounded-md flex items-center justify-between font-label text-label-sm transition-colors cursor-pointer ${
                        isSelected
                          ? "text-dark-surface-container-lowest"
                          : "text-dark-on-surface hover:bg-dark-surface-bright/40"
                      }`}
                    >
                      {isSelected ? (
                        <motion.span
                          layoutId="apple-server-active-pill"
                          transition={PILL_GLIDE_SPRING}
                          className="absolute inset-0 rounded-md bg-dark-on-surface shadow-sm"
                        />
                      ) : null}
                      <span className="relative z-10 truncate">{srv.label}</span>
                      {isSelected ? (
                        <motion.span
                          initial={{ scale: 0.4, opacity: 0 }}
                          animate={{ scale: 1, opacity: 1 }}
                          transition={PILL_GLIDE_SPRING}
                          className="relative z-10 flex items-center"
                        >
                          <Check size={14} aria-hidden="true" />
                        </motion.span>
                      ) : null}
                    </motion.button>
                  );
                })}
              </div>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>
    </div>
  );
}

export default TopBar;
