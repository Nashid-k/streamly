import React from "react";
import { Star } from "lucide-react";

export function Badge({ accent = false, className = "", children }) {
  return (
    <span className={`st-badge ${accent ? "st-badge-accent" : ""} ${className}`.trim()}>
      {children}
    </span>
  );
}

export function RatingBadge({ value, className = "" }) {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) return null;
  return (
    <span className={`st-rating-badge ${className}`.trim()} aria-label={`Rated ${num.toFixed(1)} out of 10`}>
      <Star size={11} fill="currentColor" strokeWidth={0} aria-hidden="true" />
      <span>{num.toFixed(1)}</span>
    </span>
  );
}

export function Kbd({ children, className = "" }) {
  return <kbd className={`st-kbd ${className}`.trim()}>{children}</kbd>;
}
