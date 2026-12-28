import { isValidElement } from "react";
import { Search, Film, Tv, AlertCircle } from "lucide-react";

const ICONS = {
  search: Search,
  film: Film,
  tv: Tv,
  error: AlertCircle,
};

export default function EmptyState({
  icon = "search",
  title,
  description,
  actions,
  compact = false,
}) {
  // `icon` is normally a string key, but pages with their own glyph (a clock,
  // a folder) pass a ready element instead so the frame stays identical.
  const customIcon = isValidElement(icon);
  const IconComponent = customIcon ? null : ICONS[icon] || Search;

  return (
    <div className="empty-state">
      <div className="empty-state-icon" aria-hidden="true">
        {customIcon ? (
          icon
        ) : (
          <IconComponent size={compact ? 28 : 36} strokeWidth={1.5} />
        )}
      </div>
      {title && <h2 className="empty-state-title">{title}</h2>}
      {description && <p className="empty-state-desc">{description}</p>}
      {actions && <div className="empty-state-actions">{actions}</div>}
    </div>
  );
}
