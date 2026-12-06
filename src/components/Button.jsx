import { motion, useReducedMotion } from "framer-motion";
import { PRESS_SCALE } from "../constants/motion";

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
  const reduceMotion = useReducedMotion();
  const sizeClass = size === "sm" ? "btn-sm" : "";
  const pillClass = pill ? "btn-pill" : "";
  const variantClass = `btn-${variant}`;

  return (
    <button
      className={`btn ${variantClass} ${sizeClass} ${pillClass} ${className}`}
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
