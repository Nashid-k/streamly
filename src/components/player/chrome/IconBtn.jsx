// Plain circular icon button used by every piece of player chrome.
//
// Extracted verbatim from NativePlayerView so the chrome components share one
// implementation instead of each re-declaring a button. `aria-expanded`/
// `aria-pressed` behaviour is load-bearing: the a11y tests assert the settings
// gear lights up while a sheet is open and reports `aria-expanded`.
//
// The signal theme (2026-11) keeps glyphs white by default, lights them in the
// accent when a control's panel is open, and reserves the accent fill for
// primary actions. A `badge` (the gear's "HD" tag) renders in the corner, and
// `className`/`style` pass through so callers can drop controls into chips
// without losing the shared a11y branch.
import { BTN_SIZE } from "./constants";
import { TEXT } from "./theme";

export default function IconBtn({
  label,
  onClick,
  children,
  active,
  disabled,
  expanded,
  size = BTN_SIZE,
  badge,
  className,
  style,
  ...rest
}) {
  return (
    <button
      type="button"
      className={["np-icon-btn", className].filter(Boolean).join(" ")}
      aria-label={label}
      title={label}
      disabled={disabled}
      aria-pressed={expanded ? undefined : active ? true : undefined}
      aria-expanded={expanded === undefined ? undefined : Boolean(expanded)}
      onClick={(e) => {
        e.stopPropagation();
        if (disabled) return;
        onClick?.(e);
      }}

      {...rest}
    >
      {children}
      {badge ? (
        <span className="np-hd-badge" aria-hidden="true">
          {badge}
        </span>
      ) : null}
    </button>
  );
}