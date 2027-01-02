import React from "react";
import { motion } from "framer-motion";
import { ArrowDown, ArrowUp, Server } from "lucide-react";
import { SPRING_SNAPPY } from "../../design-system/motion";

export function SettingRow({ title, description, children }) {
  return (
    <div className="st-setting-row">
      <div className="st-setting-row-copy">
        <h3 className="st-setting-row-title">{title}</h3>
        {description && <p className="st-setting-row-desc">{description}</p>}
      </div>
      <div style={{ flexShrink: 0 }}>{children}</div>
    </div>
  );
}

export function Toggle({ label, checked = false, onChange }) {
  return (
    <button
      type="button"
      role="switch"
      aria-label={label}
      aria-checked={checked}
      className="st-toggle"
      onClick={() => onChange?.(!checked)}
    >
      <span className="st-toggle-thumb" />
    </button>
  );
}

export function SegmentControl({ options = [], value, onChange, label }) {
  const layoutKey = `st-seg-${String(label || "control").replace(/\s+/g, "-")}`;
  return (
    <div className="st-mode-tabs" role="radiogroup" aria-label={label}>
      {options.map((opt) => {
        const optValue = typeof opt === "object" ? opt.value ?? opt.id : opt;
        const optLabel = typeof opt === "object" ? opt.label ?? opt.name ?? String(optValue) : String(opt);
        const active = value === optValue;
        return (
          <button
            key={String(optValue)}
            type="button"
            role="radio"
            aria-checked={active}
            className={`st-mode-tab${active ? " is-active" : ""}`}
            style={{ position: "relative" }}
            onClick={() => onChange?.(optValue)}
          >
            {active && (
              <motion.span
                layoutId={layoutKey}
                transition={SPRING_SNAPPY}
                style={{
                  position: "absolute",
                  inset: 0,
                  borderRadius: "var(--st-radius-sm)",
                  background: "var(--st-surface-3)",
                  zIndex: 0,
                }}
              />
            )}
            <span style={{ position: "relative", zIndex: 1 }}>{optLabel}</span>
          </button>
        );
      })}
    </div>
  );
}

export function SettingsDropdown({
  label,
  ariaLabel,
  value,
  options = [],
  onChange,
}) {
  return (
    <div className="st-sort-control">
      <select
        className="st-select"
        aria-label={ariaLabel || label}
        value={value}
        onChange={(e) => {
          const matched = options.find((o) => String(o.value) === e.target.value);
          onChange?.(matched ? matched.value : e.target.value);
        }}
      >
        {options.map((opt) => (
          <option key={String(opt.value)} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
    </div>
  );
}

export function ServerOrderList({ list = [], onMoveKeyboard }) {
  return (
    <ol className="st-server-list" aria-label="Playback server priority">
      {list.map((server, index) => {
        const key = typeof server === "string" ? server : server?.key || server?.id || String(index);
        const label = typeof server === "string" ? server : server?.label || server?.name || key;
        return (
          <li key={key} className={`st-server-item${index === 0 ? " is-primary" : ""}`}>
            <span
              className="st-mono"
              style={{
                width: 24,
                fontSize: 12,
                color: index === 0 ? "var(--st-accent)" : "var(--st-ink-muted)",
                fontWeight: 600,
              }}
            >
              {String(index + 1).padStart(2, "0")}
            </span>
            <Server size={14} color={index === 0 ? "var(--st-accent)" : "var(--st-ink-muted)"} aria-hidden="true" />
            <span style={{ fontSize: 14, fontWeight: 500, color: "var(--st-ink)", flex: 1 }}>
              {label}
            </span>
            {index === 0 && <span className="st-badge st-badge-accent">Primary</span>}
            <div style={{ display: "flex", gap: 4 }}>
              <button
                type="button"
                className="st-icon-btn"
                aria-label={`Move ${label} up`}
                disabled={index === 0}
                style={{ opacity: index === 0 ? 0.35 : 1 }}
                onClick={() => onMoveKeyboard?.(index, -1)}
              >
                <ArrowUp size={14} />
              </button>
              <button
                type="button"
                className="st-icon-btn"
                aria-label={`Move ${label} down`}
                disabled={index === list.length - 1}
                style={{ opacity: index === list.length - 1 ? 0.35 : 1 }}
                onClick={() => onMoveKeyboard?.(index, 1)}
              >
                <ArrowDown size={14} />
              </button>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
