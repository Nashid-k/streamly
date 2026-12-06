import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { DURATION, EASE_IN, EASE_OUT, PRESS_SCALE } from "../../constants/motion";
import { ChevronDown } from "lucide-react";

// ─── SeasonDropdown — custom styled dropdown (no native <select>) ─────────────

function SeasonDropdown({ seasons, selectedSeason, airingSeasonNumber, onSelect }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const reduceMotion = useReducedMotion();
  const seasonOptions = seasons.length > 0
    ? seasons
    : [{ seasonNumber: selectedSeason, name: `Season ${selectedSeason}` }];

  // Close on outside click / tap
  useEffect(() => {
    if (!open) return;
    const handler = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    document.addEventListener("touchstart", handler, { passive: true });
    return () => {
      document.removeEventListener("mousedown", handler);
      document.removeEventListener("touchstart", handler);
    };
  }, [open]);

  return (
    <div ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}



      >
        <span>
          <span

          />
          Season {selectedSeason}
          {airingSeasonNumber === selectedSeason && (
            <span
              className="content-badge content-badge--tab"
              aria-label="Currently airing"
              title="Currently airing"
            >
              Airing
            </span>
          )}
        </span>
        <span



        >
          <ChevronDown size={16} />
        </span>
      </button>

      <>
        {open && (
          <div





          >
            {seasonOptions.map((season, index) => {
                const seasonNumber = season.seasonNumber;
                const isSelected = seasonNumber === selectedSeason;
                const isAiringSeason = seasonNumber === airingSeasonNumber;
                return (
                  <button
                    key={seasonNumber}
                    onClick={() => {
                      setOpen(false);
                      onSelect(seasonNumber);
                    }}


                  >
                    {isSelected && (
                      <span

                      />
                    )}
                    {!isSelected && <span />}
                    <span>Season {seasonNumber}</span>
{isAiringSeason && (
                      <span
                        className="content-badge content-badge--tab"
                        aria-label="Currently airing"
                      >
                        Airing
                      </span>
                    )}
                  </button>
                );
              })}
          </div>
        )}
      </>
    </div>
  );
}

export default SeasonDropdown;