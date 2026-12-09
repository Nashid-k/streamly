import { useState, useEffect, useRef } from "react";
import { ChevronDown } from "lucide-react";
// ─── SeasonDropdown — custom styled dropdown (no native <select>) ─────────────
function SeasonDropdown({ seasons, selectedSeason, airingSeasonNumber, onSelect }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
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
    <div ref={ref} className="season-dropdown-wrap">
      <button
        onClick={() => setOpen((o) => !o)}
        className="season-dropdown-trigger"
        aria-label={`Season ${selectedSeason}`}
        aria-expanded={open}
        aria-haspopup="listbox"
      >
        <span className="season-dropdown-label">
          <span className="season-dropdown-chevron-wrap">
            <ChevronDown size={16} className={`season-dropdown-chevron ${open ? "is-open" : ""}`} />
          </span>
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
      </button>
      <>
        {open && (
          <div
            role="listbox"
            aria-label={`Season ${selectedSeason}`}
            className="season-dropdown-menu"
            style={{
              position: "absolute",
              top: "100%",
              left: 0,
              right: 0,
              marginTop: 8,
              minWidth: 160,
              maxHeight: 240,
              overflowY: "auto",
              zIndex: 50,
            }}
          >
            {seasonOptions.map((season, _index) => {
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
                    role="option"
                    aria-selected={isSelected}
                    tabIndex={isSelected ? 0 : -1}
                    className={`season-dropdown-item${isSelected ? " is-selected" : ""}`}
                  >
                    {isSelected && (
                      <span className="season-dropdown-check" />
                    )}
                    {!isSelected && <span className="season-dropdown-check-empty" />}
                    <span className="season-dropdown-item-label">Season {seasonNumber}</span>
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
