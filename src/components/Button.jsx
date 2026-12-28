export default function Button({
  children,
  variant = "secondary",
  size = "md",
  pill = false,
  icon: Icon,
  iconRight: IconRight,
  onClick,
  disabled = false,
  className = "",
  style: overrideStyle,
  ...props
}) {
  const sizeClass = size === "sm" ? "btn-sm" : "";
  const pillClass = pill ? "btn-pill" : "";
  const variantClass = `btn-${variant}`;

  return (
    <button
      className={`btn ${variantClass} ${sizeClass} ${pillClass} ${className}`.trim()}
      style={overrideStyle}
      onClick={onClick}
      disabled={disabled}
      {...props}
    >
      {Icon && <Icon size={size === "sm" ? 14 : 16} />}
      {children}
      {IconRight && <IconRight size={size === "sm" ? 14 : 16} />}
    </button>
  );
}
