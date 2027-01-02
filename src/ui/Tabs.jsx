import React from "react";
import { motion } from "framer-motion";
import { SPRING_SNAPPY } from "../design-system/motion";

export function Tabs({ items, activeId, onChange, layoutId = "st-tab-indicator", className = "" }) {
  return (
    <div
      role="tablist"
      className={className}
      style={{
        display: "flex",
        alignItems: "center",
        gap: "4px",
        borderBottom: "1px solid var(--st-border)",
        overflowX: "auto",
      }}
    >
      {items.map((item) => {
        const isActive = item.id === activeId;
        return (
          <button
            key={item.id}
            role="tab"
            type="button"
            aria-selected={isActive}
            onClick={() => onChange(item.id)}
            style={{
              position: "relative",
              padding: "12px 16px",
              background: "transparent",
              border: "none",
              color: isActive ? "var(--st-ink)" : "var(--st-ink-muted)",
              fontFamily: "var(--st-font-sans)",
              fontSize: "13.5px",
              fontWeight: isActive ? 600 : 500,
              cursor: "pointer",
              whiteSpace: "nowrap",
              transition: "color 160ms ease",
            }}
          >
            {item.label}
            {isActive && (
              <motion.span
                layoutId={layoutId}
                transition={SPRING_SNAPPY}
                style={{
                  position: "absolute",
                  left: 12,
                  right: 12,
                  bottom: 0,
                  height: 2,
                  background: "var(--st-accent)",
                  borderRadius: 2,
                }}
              />
            )}
          </button>
        );
      })}
    </div>
  );
}
