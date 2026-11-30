import { Check } from "lucide-react";

/* ── Menu row inside a 2.0 filter panel ────────────────────────────────── */
function MenuItem({ label, selected, onSelect, icon, index = 0 }) {
  return (
    <button
      type="button"
      role="option"
      aria-selected={selected}
      onClick={onSelect}
      style={{ "--opt-i": Math.min(index, 12) }}
      className={`discovery-menu__item${selected ? " is-selected" : ""}`}
    >
      <span className="discovery-menu__label">{label}</span>
      <span className="discovery-menu__end">
        {icon}
        {selected && <Check size={14} className="discovery-menu__check" aria-hidden="true" />}
      </span>
    </button>
  );
}

export default MenuItem;
