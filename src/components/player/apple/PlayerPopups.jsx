import { AnimatePresence, motion } from "framer-motion";
import { Check, ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import {
  BUTTON_LIQUID_SPRING,
  FLUID_MORPH_SPRING,
  PILL_GLIDE_SPRING,
  popupSurfaceVariants,
  settingsPageVariants,
} from "./motion";

const ICON_SIZE_OPTIONS = [
  { value: "sm", label: "Compact" },
  { value: "md", label: "Default" },
  { value: "lg", label: "Large" },
];

const PAUSE_DELAY_OPTIONS = [
  { value: 5, label: "5s" },
  { value: 10, label: "10s" },
  { value: 15, label: "15s" },
  { value: 0, label: "Off" },
];

const COLOR_OPTIONS = [
  { value: "white", label: "White" },
  { value: "yellow", label: "Yellow" },
  { value: "cyan", label: "Cyan" },
  { value: "green", label: "Green" },
];

function ScrollTrack({ scrollKey, children }) {
  const ref = useRef(null);
  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const selected = root.querySelector('[aria-pressed="true"]');
    if (selected && typeof selected.scrollIntoView === "function") {
      selected.scrollIntoView({ block: "nearest", behavior: "auto" });
    }
  }, [scrollKey]);
  return (
    <div ref={ref} className="glass-track ap-track-group ap-track-scroll np-apple-scroll">
      {children}
    </div>
  );
}

/* ── Shared shell ─────────────────────────────────────────────────────────── */

function PopupShell({ label, direction, children }) {
  return (
    <motion.div
      layout="size"
      custom={direction}
      variants={popupSurfaceVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      transition={{ layout: FLUID_MORPH_SPRING }}
      style={{ transformOrigin: "bottom right" }}
      role="dialog"
      aria-label={label}
      data-player-control-surface="true"
      className="liquid-glass ap-popup"
    >
      <div className="relative">{children}</div>
    </motion.div>
  );
}

function OptionRow({ groupId, selected, onSelect, label, meta, description, disabled }) {
  return (
    <motion.button
      type="button"
      whileHover={disabled ? undefined : { x: selected ? 0 : 2 }}
      whileTap={disabled ? undefined : { scale: 0.97 }}
      transition={BUTTON_LIQUID_SPRING}
      disabled={disabled}
      onClick={disabled ? undefined : onSelect}
      aria-pressed={selected}
      className={`ap-option-row ${description ? "ap-option-row--stacked" : ""} font-label text-label-sm ${
        disabled ? "opacity-45 cursor-not-allowed" : "cursor-pointer"
      } ${selected ? "ap-option-row--selected" : "ap-option-row--idle"}`}
    >
      {selected ? (
        <motion.span
          layoutId={`apple-opt-pill-${groupId}`}
          transition={PILL_GLIDE_SPRING}
          className="ap-option-pill"
        />
      ) : null}
      {description ? (
        <span className="ap-option-main">
          <span className="truncate font-semibold">{label}</span>
          <span className="ap-option-desc">{description}</span>
        </span>
      ) : (
        <span className="relative z-10 min-w-0 truncate text-left">{label}</span>
      )}
      {meta || selected ? (
        <span className="ap-option-meta">
          {meta ? <span className="ap-option-sub truncate">{meta}</span> : null}
          {selected ? <Check size={15} className="shrink-0" aria-hidden="true" /> : null}
        </span>
      ) : null}
    </motion.button>
  );
}

function Seg({ options, value, onChange, ariaLabel, columns = 4 }) {
  const gridClass =
    columns === 3 ? "grid-cols-3" : columns === 2 ? "grid-cols-2" : "grid-cols-4";
  return (
    <div
      className={`glass-track ap-seg-group ${gridClass}`}
      role="radiogroup"
      aria-label={ariaLabel}
    >
      {options.map((o) => {
        const active = o.value === value;
        return (
          <motion.button
            key={`${o.value}-${o.label}`}
            type="button"
            role="radio"
            aria-checked={active}
            whileTap={{ scale: 0.94 }}
            onClick={() => onChange(o.value)}
            className={`ap-seg-btn font-label text-label-sm ${
              active ? "ap-seg-btn--selected" : "ap-seg-btn--idle"
            }`}
          >
            {active ? (
              <motion.span
                layoutId={`apple-seg-pill-${ariaLabel}`}
                transition={PILL_GLIDE_SPRING}
                className="ap-seg-pill"
              />
            ) : null}
            <span className="relative z-10">{o.label}</span>
          </motion.button>
        );
      })}
    </div>
  );
}

function SwitchRow({ label, checked, onToggle }) {
  return (
    <div className="glass-track ap-switch-row">
      <span className="font-label text-label-sm text-dark-on-surface">{label}</span>
      <motion.button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        whileTap={{ scale: 0.92 }}
        onClick={onToggle}
        className={`ap-switch ${checked ? "ap-switch--on" : "ap-switch--off"}`}
      >
        <motion.span layout transition={PILL_GLIDE_SPRING} className="ap-switch-thumb" />
      </motion.button>
    </div>
  );
}

function BackHeader({ pageLabel, onBack, meta }) {
  return (
    <div className="ap-popup-head">
      <motion.button
        type="button"
        whileHover={{ x: -2 }}
        whileTap={{ scale: 0.96 }}
        transition={BUTTON_LIQUID_SPRING}
        onClick={onBack}
        className="ap-popup-back font-label text-label-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-dark-primary"
      >
        <ChevronLeft size={16} aria-hidden="true" />
        <span>Settings</span>
        <span className="ap-popup-back-page truncate">· {pageLabel}</span>
      </motion.button>
      {meta ? (
        <span className="font-mono text-mono-time text-dark-on-surface-variant tabular-nums shrink-0">
          {meta}
        </span>
      ) : null}
    </div>
  );
}

/* ── Settings ─────────────────────────────────────────────────────────────── */

export function SettingsPopup({
  direction = 0,
  page = "root",
  onNavigate,
  qualityValue,
  qualityOptions = [],
  autoLevel = true,
  qualityNote = "",
  sourceVariants = [],
  sourceHeight = null,
  onPickSourceQuality,
  onPickQuality,
  onPickAuto,
  sources = [],
  activeSourceKey,
  onPickSource,
  playbackRate = 1,
  speedOptions = [],
  onPickPlaybackRate,
  aspectRatioIndex = 0,
  aspectOptions = [],
  onPickAspect,
  pausePreviewDelay = 5,
  onChangePausePreviewDelay,
  volumeBoost = 1,
  onChangeVolumeBoost,
  autoplay = true,
  onToggleAutoplay,
  subtitleSize,
  subtitleBg,
  subtitlePos,
  posOptions = [],
  onChangeSubtitlePos,
  subtitleLabel = "Off",
  audioLabel = "Tracks",
  sizeOptions = [],
  onChangeSubtitleSize,
  bgOptions = [],
  onChangeSubtitleBg,
  ambientEnabled = false,
  onToggleAmbient,
  iconSize = "md",
  onChangeIconSize,
  playerMode,
  onToggleMode,
  onOpenSubtitles,
  onOpenAudio,
}) {
  const directionRef = useRef(1);
  const [highlightedRow, setHighlightedRow] = useState("quality");

  const navigate = (next) => {
    directionRef.current = next === "root" ? -1 : 1;
    onNavigate?.(next);
  };

  const aspectLabel =
    aspectOptions[aspectRatioIndex]?.short || aspectOptions[aspectRatioIndex]?.name || "";
  const summary = `${qualityValue} · ${Number(playbackRate).toFixed(2)}×`;

  const rootRows = [
    { id: "quality", label: "Quality", value: qualityValue },
    {
      id: "source",
      label: "Source",
      value: sources.find((s) => s.key === activeSourceKey)?.label || "Auto",
    },
    {
      id: "playback",
      label: "Playback Control",
      value: `${Number(playbackRate).toFixed(2)}× · ${aspectLabel}`,
    },
    {
      id: "appearance",
      label: "Player Appearance",
      value: ambientEnabled ? "Ambient" : "Minimal",
    },
    {
      id: "subtitles",
      label: "Subtitles",
      value: subtitleLabel,
      action: onOpenSubtitles,
    },
    { id: "audio", label: "Audio", value: audioLabel, action: onOpenAudio },
  ];

  return (
    <PopupShell label="Playback settings" direction={direction}>
      <AnimatePresence mode="popLayout" initial={false} custom={directionRef.current}>
        {page === "root" ? (
          <motion.div
            key="root"
            custom={directionRef.current}
            variants={settingsPageVariants}
            initial="enter"
            animate="center"
            exit="exit"
            className="ap-popup-stack"
          >
            <div className="ap-popup-head">
              <span className="font-label text-label-lg text-dark-on-surface">Settings</span>
              <span className="font-mono text-mono-time text-dark-on-surface-variant tabular-nums">
                {summary}
              </span>
            </div>

            <div className="glass-track ap-track-group">
              {rootRows.map((row) => {
                const isHighlighted = highlightedRow === row.id;
                return (
                  <motion.button
                    key={row.id}
                    type="button"
                    whileTap={{ scale: 0.97 }}
                    transition={BUTTON_LIQUID_SPRING}
                    onMouseEnter={() => setHighlightedRow(row.id)}
                    onFocus={() => setHighlightedRow(row.id)}
                    onClick={() => {
                      if (row.action) row.action();
                      else navigate(row.id);
                    }}
                    className={`ap-settings-row font-label text-label-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-dark-primary ${
                      isHighlighted ? "ap-settings-row--active" : "ap-settings-row--idle"
                    }`}
                  >
                    {isHighlighted ? (
                      <motion.span
                        layoutId="apple-settings-highlight"
                        transition={PILL_GLIDE_SPRING}
                        className="ap-option-pill"
                      />
                    ) : null}
                    <span className="relative z-10 shrink-0">{row.label}</span>
                    <span className="relative z-10 ap-settings-row-value flex items-center gap-1 min-w-0">
                      <span className="truncate">{row.value}</span>
                      <ChevronRight size={16} aria-hidden="true" className="shrink-0" />
                    </span>
                  </motion.button>
                );
              })}
            </div>
          </motion.div>
        ) : null}

        {page === "quality" ? (
          <motion.div
            key="quality"
            custom={directionRef.current}
            variants={settingsPageVariants}
            initial="enter"
            animate="center"
            exit="exit"
            className="ap-popup-stack"
          >
            <BackHeader pageLabel="Quality" onBack={() => navigate("root")} meta={qualityValue} />
            {qualityNote ? (
              <p className="ap-quality-note font-label text-label-sm">{qualityNote}</p>
            ) : null}
            <ScrollTrack scrollKey={`quality-${autoLevel}-${qualityOptions.length}`}>
              <OptionRow
                groupId="quality"
                selected={autoLevel !== false}
                onSelect={() => onPickAuto?.()}
                label="Auto"
                meta="Adapts"
              />
              {qualityOptions.map((q) => (
                <OptionRow
                  key={`${q.height}`}
                  groupId="quality"
                  selected={autoLevel === false && q.height === q.selectedHeight}
                  onSelect={() => onPickQuality?.(q)}
                  label={q.label}
                  meta={q.height >= 2160 ? "4K" : `${q.height}p`}
                />
              ))}
            </ScrollTrack>
            {Array.isArray(sourceVariants) && sourceVariants.length > 1 ? (
              <div className="ap-popup-divider">
                <span className="font-label text-label-sm text-dark-on-surface-variant">
                  Source Stream
                </span>
                <ScrollTrack scrollKey={`source-q-${sourceHeight}`}>
                  <OptionRow
                    groupId="source-quality"
                    selected={!sourceHeight}
                    onSelect={() => onPickSourceQuality?.(null)}
                    label="Auto"
                    meta="Provider"
                  />
                  {sourceVariants.map((v) => (
                    <OptionRow
                      key={`sv-${v.height}`}
                      groupId="source-quality"
                      selected={sourceHeight === v.height}
                      onSelect={() => onPickSourceQuality?.(v.height)}
                      label={v.height >= 2160 ? "4K" : `${v.height}p`}
                      meta={v.label || ""}
                    />
                  ))}
                </ScrollTrack>
              </div>
            ) : null}
          </motion.div>
        ) : null}

        {page === "source" ? (
          <motion.div
            key="source"
            custom={directionRef.current}
            variants={settingsPageVariants}
            initial="enter"
            animate="center"
            exit="exit"
            className="ap-popup-stack"
          >
            <BackHeader pageLabel="Source" onBack={() => navigate("root")} />
            <ScrollTrack scrollKey={`source-${activeSourceKey}`}>
              {sources.map((s) => (
                <OptionRow
                  key={s.key}
                  groupId="source"
                  selected={s.key === activeSourceKey}
                  onSelect={() => onPickSource?.(s.key)}
                  label={s.label}
                  description={s.tag}
                />
              ))}
            </ScrollTrack>
          </motion.div>
        ) : null}

        {page === "playback" ? (
          <motion.div
            key="playback"
            custom={directionRef.current}
            variants={settingsPageVariants}
            initial="enter"
            animate="center"
            exit="exit"
            className="ap-popup-stack"
          >
            <BackHeader pageLabel="Playback Control" onBack={() => navigate("root")} />

            <div className="ap-popup-section">
              <span className="font-label text-label-sm text-dark-on-surface-variant">
                Playback Speed
              </span>
              <Seg
                ariaLabel="Playback speed"
                columns={3}
                options={speedOptions}
                value={playbackRate}
                onChange={(v) => onPickPlaybackRate?.(v)}
              />
            </div>

            <div className="ap-popup-section">
              <span className="font-label text-label-sm text-dark-on-surface-variant">
                Aspect Ratio
              </span>
              <Seg
                ariaLabel="Aspect ratio"
                columns={3}
                options={aspectOptions.map((a) => ({ value: a.index, label: a.short || a.name }))}
                value={aspectRatioIndex}
                onChange={(v) => onPickAspect?.(v)}
              />
            </div>

            <div className="ap-popup-section">
              <span className="font-label text-label-sm text-dark-on-surface-variant">
                Pause Preview Delay
              </span>
              <Seg
                ariaLabel="Pause preview delay"
                columns={4}
                options={PAUSE_DELAY_OPTIONS}
                value={pausePreviewDelay}
                onChange={(v) => onChangePausePreviewDelay?.(v)}
              />
            </div>

            <div className="ap-popup-section">
              <span className="font-label text-label-sm text-dark-on-surface-variant">
                Volume Boost
              </span>
              <Seg
                ariaLabel="Volume boost"
                columns={3}
                options={[
                  { value: 1, label: "1×" },
                  { value: 1.5, label: "1.5×" },
                  { value: 2, label: "2×" },
                ]}
                value={volumeBoost}
                onChange={(v) => onChangeVolumeBoost?.(v)}
              />
            </div>

            <SwitchRow label="Autoplay next episode" checked={autoplay} onToggle={onToggleAutoplay} />

            {typeof onToggleMode === "function" ? (
              <div className="glass-track ap-switch-row">
                <span className="font-label text-label-sm text-dark-on-surface">Player mode</span>
                <button
                  type="button"
                  onClick={onToggleMode}
                  className="font-label text-label-sm ap-restart-btn glass-track"
                >
                  {playerMode === "embed" ? "Embed" : "Streamly"}
                </button>
              </div>
            ) : null}
          </motion.div>
        ) : null}

        {page === "appearance" ? (
          <motion.div
            key="appearance"
            custom={directionRef.current}
            variants={settingsPageVariants}
            initial="enter"
            animate="center"
            exit="exit"
            className="ap-popup-stack"
          >
            <BackHeader pageLabel="Player Appearance" onBack={() => navigate("root")} />

            <SwitchRow label="Ambient Mode" checked={ambientEnabled} onToggle={onToggleAmbient} />

            <div className="ap-popup-section">
              <span className="font-label text-label-sm text-dark-on-surface-variant">
                Icon Size
              </span>
              <Seg
                ariaLabel="Icon size"
                columns={3}
                options={ICON_SIZE_OPTIONS}
                value={iconSize}
                onChange={(v) => onChangeIconSize?.(v)}
              />
            </div>

            <div className="ap-popup-section">
              <span className="font-label text-label-sm text-dark-on-surface-variant">
                Subtitle Size
              </span>
              <Seg
                ariaLabel="Subtitle size"
                columns={4}
                options={sizeOptions}
                value={subtitleSize}
                onChange={(v) => onChangeSubtitleSize?.(v)}
              />
            </div>

            <div className="ap-popup-section">
              <span className="font-label text-label-sm text-dark-on-surface-variant">
                Subtitle Background
              </span>
              <Seg
                ariaLabel="Subtitle background"
                columns={4}
                options={bgOptions}
                value={subtitleBg}
                onChange={(v) => onChangeSubtitleBg?.(v)}
              />
            </div>

            <div className="ap-popup-section">
              <span className="font-label text-label-sm text-dark-on-surface-variant">
                Subtitle Position
              </span>
              <Seg
                ariaLabel="Subtitle position"
                columns={3}
                options={posOptions}
                value={subtitlePos}
                onChange={(v) => onChangeSubtitlePos?.(v)}
              />
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </PopupShell>
  );
}

/* ── Audio ────────────────────────────────────────────────────────────────── */

export function AudioPopup({ direction = 0, rows = [], onPick }) {
  return (
    <PopupShell label="Audio options" direction={direction}>
      <div className="ap-popup-stack">
        <div className="ap-popup-head">
          <span className="font-label text-label-lg text-dark-on-surface">Audio</span>
          <span className="font-mono text-mono-time text-dark-on-surface-variant truncate max-w-[140px]">
            {rows.find((r) => r.selected)?.title || ""}
          </span>
        </div>
        <ScrollTrack scrollKey={`audio-${rows.find((r) => r.selected)?.key || ""}`}>
          {rows.length === 0 ? (
            <p className="ap-popup-empty font-label text-label-sm">
              Only the source&apos;s original track is available.
            </p>
          ) : null}
          {rows.map((r) => (
            <OptionRow
              key={r.key}
              groupId="audio"
              selected={r.selected}
              disabled={r.disabled}
              onSelect={() => onPick?.(r)}
              label={r.title}
              meta={r.sub}
            />
          ))}
        </ScrollTrack>
      </div>
    </PopupShell>
  );
}

/* ── Subtitles ────────────────────────────────────────────────────────────── */

export function SubtitlesPopup({
  direction = 0,
  tracks = [],
  currentLanguage,
  fetching = false,
  error = "",
  sizeIndex,
  sizeOptions = [],
  onChangeSize,
  colorName = "white",
  onChangeColor,
  bgIndex,
  bgOptions = [],
  onChangeBg,
  positionIndex,
  positionOptions = [],
  onChangePosition,
  onSelectTrack,
  onTurnOff,
}) {
  return (
    <PopupShell label="Subtitles" direction={direction}>
      <div className="ap-popup-stack">
        <div className="ap-popup-head">
          <span className="font-label text-label-lg text-dark-on-surface">Subtitles</span>
          <span className="font-mono text-mono-time text-dark-on-surface-variant truncate max-w-[140px]">
            {fetching ? "Searching…" : currentLanguage || "Off"}
          </span>
        </div>

        {error ? (
          <p role="status" className="ap-popup-empty font-label text-label-sm text-dark-error">
            {error}
          </p>
        ) : null}

        <ScrollTrack scrollKey={`subtitles-${currentLanguage || "off"}-${tracks.length}`}>
          <OptionRow
            groupId="subtitles"
            selected={!currentLanguage}
            onSelect={() => onTurnOff?.()}
            label="Off"
          />
          {tracks.map((t) => (
            <OptionRow
              key={t.languageId || t.language}
              groupId="subtitles"
              selected={t.language === currentLanguage}
              onSelect={() => onSelectTrack?.(t)}
              label={t.language}
            />
          ))}
          {!fetching && tracks.length === 0 ? (
            <p className="ap-popup-empty font-label text-label-sm">
              No subtitles found for this title.
            </p>
          ) : null}
        </ScrollTrack>

        <div className="ap-popup-divider">
          <span className="font-label text-label-sm text-dark-on-surface-variant">
            Live Preview
          </span>
          <div className="st-sub-preview-box" aria-hidden="true">
            <span
              className={`st-sub-preview-sample st-sub-preview-sample--${
                sizeIndex === 0 ? "sm" : sizeIndex === 2 ? "lg" : sizeIndex === 3 ? "xl" : "md"
              } st-sub-preview-sample--${colorName} st-sub-preview-sample--bg-${bgIndex}`}
            >
              Sample caption line
            </span>
          </div>
        </div>

        <div className="ap-popup-divider">
          <span className="font-label text-label-sm text-dark-on-surface-variant">
            Subtitle Appearance
          </span>
          <Seg
            ariaLabel="Subtitle size"
            columns={4}
            options={sizeOptions}
            value={sizeIndex}
            onChange={(v) => onChangeSize?.(v)}
          />
          <Seg
            ariaLabel="Subtitle color"
            columns={4}
            options={COLOR_OPTIONS}
            value={colorName}
            onChange={(v) => onChangeColor?.(v)}
          />
          <Seg
            ariaLabel="Subtitle background"
            columns={4}
            options={bgOptions}
            value={bgIndex}
            onChange={(v) => onChangeBg?.(v)}
          />
          <Seg
            ariaLabel="Subtitle position"
            columns={3}
            options={positionOptions}
            value={positionIndex}
            onChange={(v) => onChangePosition?.(v)}
          />
        </div>
      </div>
    </PopupShell>
  );
}
