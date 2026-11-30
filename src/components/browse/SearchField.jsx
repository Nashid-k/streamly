import { Search, X } from "lucide-react";

/* ── 2.0 frosted glass capsule search field ─────────────────────────────── */
function SearchField({ value, onChange, placeholder }) {
  return (
    <div className={`browse-search glass${value ? " has-value" : ""}`}>
      <Search size={15} className="browse-search__icon" aria-hidden="true" />
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="browse-search__input"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label="Clear search"
          className="browse-search__clear"
        >
          <X size={14} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

export default SearchField;
