/**
 * Chip — shared pill filter/sort control. One source of truth for the
 * active state so pages no longer restyle pills inline.
 */
export default function Chip({
  children,
  active = false,
  size = "md",
  onClick,
  className = "",
  ...props
}) {
  const sizeClass = size === "sm" ? "chip--sm" : "";
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`chip${active ? " chip--active" : ""}${sizeClass ? ` ${sizeClass}` : ""}${className ? ` ${className}` : ""}`}
      {...props}
    >
      {children}
    </button>
  );
}
