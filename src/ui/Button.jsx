import React from "react";

export function Button({
  variant = "primary",
  size = "md",
  className = "",
  type = "button",
  children,
  ...rest
}) {
  return (
    <button
      type={type}
      className={`st-btn st-btn-${size} st-btn-${variant} ${className}`.trim()}
      {...rest}
    >
      {children}
    </button>
  );
}

export function IconButton({
  label,
  bordered = false,
  className = "",
  type = "button",
  children,
  ...rest
}) {
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      data-bordered={bordered ? "true" : undefined}
      className={`st-icon-btn ${className}`.trim()}
      {...rest}
    >
      {children}
    </button>
  );
}
