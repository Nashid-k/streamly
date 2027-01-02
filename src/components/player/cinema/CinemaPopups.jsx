import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useRef } from "react";
import { IconCheck, IconChevronLeft, IconChevronRight } from "./icons";

const EASE = [0.22, 1, 0.36, 1];
const POPUP_SPRING = { type: "spring", stiffness: 420, damping: 32, mass: 0.82 };
const SEG_SPRING = { type: "spring", stiffness: 480, damping: 36, mass: 0.7 };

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

function ScrollList({ scrollKey, children }) {
  const ref = useRef(null);
  useEffect(() => {
    const selected = ref.current?.querySelector('[aria-pressed="true"]');
    selected?.scrollIntoView?.({ block: "nearest", behavior: "auto" });
  }, [scrollKey]);
  return (
    <div ref={ref} className="sc-option-list sc-scroll">
      {children}
    </div>
  );
}

function PopupShell({ label, children }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12, scale: 0.955 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 8, scale: 0.96 }}
      transition={POPUP_SPRING}
      style={{ transformOrigin: "bottom right" }}
      role="dialog"
      aria-label={label}
      data-player-control-surface="true"
      className="sc-popup"
    >
      {children}
    </motion.div>
  );
}

function OptionRow({ selected, onSelect, label, meta, description, disabled }) {
  return (
    <motion.button
      type="button"
      disabled={disabled}
      whileTap={disabled ? undefined : { scale: 0.985 }}
      onClick={disabled ? undefined : onSelect}
      aria-pressed={selected}
      className={`sc-option-row ${selected ? "is-selected" : ""}`}
    >
      {description ? (
        <span className="sc-option-main">
          <span className="truncate">{label}</span>
          <span className="sc-option-desc truncate">{description}</span>
        </span>
      ) : (
        <span className="truncate">{label}</span>
      )}
      {meta || selected ? (
        <span className="sc-option-meta">
          {meta ? <span className="truncate">{meta}</span> : null}
          {selected ? (
            <motion.span
              initial={{ scale: 0.6, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.16, ease: EASE }}
              style={{ display: "inline-flex" }}
            >
              <IconCheck size={14} />
            </motion.span>
          ) : null}
        </span>
      ) : null}
    </motion.button>
  );
}

function Seg({ options, value, onChange, ariaLabel, columns = 4 }) {
  const cls = columns === 2 ? "sc-seg--2" : columns === 3 ? "sc-seg--3" : "sc-seg--4";
  const groupId = String(ariaLabel || "seg").toLowerCase().replace(/[^a-z0-9]+/g, "-");
  return (
    <div className={`sc-seg ${cls}`} role="radiogroup" aria-label={ariaLabel}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={`${o.value}-${o.label}`}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.value)}
            className={`sc-seg-btn ${active ? "is-active" : ""}`}
          >
            {active ? (
              <motion.span
                layoutId={`sc-seg-pill-${groupId}`}
                transition={SEG_SPRING}
                className="sc-seg-pill"
              />
            ) : null}
            <span className="sc-seg-label">{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}

function SwitchRow({ label, checked, onToggle }) {
  return (
    <div className="sc-switch-row">
      <span>{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={onToggle}
        className={`sc-switch ${checked ? "is-on" : ""}`}
      >
        <motion.span
          className="sc-switch-knob"
          animate={{ x: checked ? 16 : 0 }}
          transition={{ type: "spring", stiffness: 520, damping: 30 }}
        />
      </button>
    </div>
  );
}

function BackHeader({ pageLabel, onBack, meta }) {
  return (
    <div className="sc-popup-head">
      <motion.button
        type="button"
        whileHover={{ x: -2 }}
        whileTap={{ scale: 0.96 }}
        onClick={onBack}
        className="sc-popup-back"
      >
        <IconChevronLeft size={15} />
        <span>Settings</span>
        <span className="sc-popup-back-sub">/ {pageLabel}</span>
      </motion.button>
      {meta ? <span className="sc-popup-meta">{meta}</span> : null}
    </div>
  );
}

export function CinemaSettingsPopup({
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
  const aspectLabel =
    aspectOptions[aspectRatioIndex]?.short || aspectOptions[aspectRatioIndex]?.name || "";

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
    { id: "subtitles", label: "Subtitles", value: subtitleLabel, action: onOpenSubtitles },
    { id: "audio", label: "Audio", value: audioLabel, action: onOpenAudio },
  ];

  return (
    <PopupShell label="Playback settings">
      <AnimatePresence mode="wait" initial={false}>
        {page === "root" ? (
          <motion.div
            key="sc-root"
            initial={{ opacity: 0, x: -12 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -10 }}
            transition={{ duration: 0.16, ease: EASE }}
            className="sc-popup-stack"
          >
            <div className="sc-popup-head">
              <span className="sc-popup-title">Settings</span>
              <span className="sc-popup-meta">
                {qualityValue} · {Number(playbackRate).toFixed(2)}×
              </span>
            </div>
            <div className="sc-option-list">
              {rootRows.map((row) => (
                <motion.button
                  key={row.id}
                  type="button"
                  whileTap={{ scale: 0.985 }}
                  onClick={() => (row.action ? row.action() : onNavigate?.(row.id))}
                  className="sc-option-row"
                >
                  <span>{row.label}</span>
                  <span className="sc-option-meta">
                    <span className="truncate">{row.value}</span>
                    <IconChevronRight size={14} />
                  </span>
                </motion.button>
              ))}
            </div>
          </motion.div>
        ) : null}

        {page === "quality" ? (
          <motion.div
            key="sc-quality"
            initial={{ opacity: 0, x: 14 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 10 }}
            transition={{ duration: 0.16, ease: EASE }}
            className="sc-popup-stack"
          >
            <BackHeader pageLabel="Quality" onBack={() => onNavigate?.("root")} meta={qualityValue} />
            {qualityNote ? <p className="sc-note">{qualityNote}</p> : null}
            <ScrollList scrollKey={`q-${autoLevel}-${qualityOptions.length}`}>
              <OptionRow
                selected={autoLevel !== false}
                onSelect={() => onPickAuto?.()}
                label="Auto"
                meta="Adaptive"
              />
              {qualityOptions.map((q) => (
                <OptionRow
                  key={`${q.height}`}
                  selected={autoLevel === false && q.height === q.selectedHeight}
                  onSelect={() => onPickQuality?.(q)}
                  label={q.label}
                  meta={q.height >= 2160 ? "4K" : `${q.height}p`}
                />
              ))}
            </ScrollList>
            {Array.isArray(sourceVariants) && sourceVariants.length > 1 ? (
              <div className="sc-popup-divider">
                <span className="sc-section-label">Source Stream</span>
                <ScrollList scrollKey={`sv-${sourceHeight}`}>
                  <OptionRow
                    selected={!sourceHeight}
                    onSelect={() => onPickSourceQuality?.(null)}
                    label="Auto"
                    meta="Provider"
                  />
                  {sourceVariants.map((v) => (
                    <OptionRow
                      key={`sv-${v.height}`}
                      selected={sourceHeight === v.height}
                      onSelect={() => onPickSourceQuality?.(v.height)}
                      label={v.height >= 2160 ? "4K" : `${v.height}p`}
                      meta={v.label || ""}
                    />
                  ))}
                </ScrollList>
              </div>
            ) : null}
          </motion.div>
        ) : null}

        {page === "source" ? (
          <motion.div
            key="sc-source"
            initial={{ opacity: 0, x: 14 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 10 }}
            transition={{ duration: 0.16, ease: EASE }}
            className="sc-popup-stack"
          >
            <BackHeader pageLabel="Source" onBack={() => onNavigate?.("root")} />
            <ScrollList scrollKey={`src-${activeSourceKey}`}>
              {sources.map((s) => (
                <OptionRow
                  key={s.key}
                  selected={s.key === activeSourceKey}
                  onSelect={() => onPickSource?.(s.key)}
                  label={s.label}
                  description={s.tag}
                />
              ))}
            </ScrollList>
          </motion.div>
        ) : null}

        {page === "playback" ? (
          <motion.div
            key="sc-playback"
            initial={{ opacity: 0, x: 14 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 10 }}
            transition={{ duration: 0.16, ease: EASE }}
            className="sc-popup-stack sc-scroll"
            style={{ maxHeight: "56vh" }}
          >
            <BackHeader pageLabel="Playback Control" onBack={() => onNavigate?.("root")} />

            <div className="sc-section">
              <span className="sc-section-label">Playback Speed</span>
              <Seg ariaLabel="Playback speed" columns={3} options={speedOptions} value={playbackRate} onChange={(v) => onPickPlaybackRate?.(v)} />
            </div>

            <div className="sc-section">
              <span className="sc-section-label">Aspect Ratio</span>
              <Seg
                ariaLabel="Aspect ratio"
                columns={3}
                options={aspectOptions.map((a) => ({ value: a.index, label: a.short || a.name }))}
                value={aspectRatioIndex}
                onChange={(v) => onPickAspect?.(v)}
              />
            </div>

            <div className="sc-section">
              <span className="sc-section-label">Pause Preview Delay</span>
              <Seg ariaLabel="Pause preview delay" columns={4} options={PAUSE_DELAY_OPTIONS} value={pausePreviewDelay} onChange={(v) => onChangePausePreviewDelay?.(v)} />
            </div>

            <div className="sc-section">
              <span className="sc-section-label">Volume Boost</span>
              <Seg
                ariaLabel="Volume boost"
                columns={3}
                options={[{ value: 1, label: "1×" }, { value: 1.5, label: "1.5×" }, { value: 2, label: "2×" }]}
                value={volumeBoost}
                onChange={(v) => onChangeVolumeBoost?.(v)}
              />
            </div>

            <SwitchRow label="Autoplay next episode" checked={autoplay} onToggle={onToggleAutoplay} />

            {typeof onToggleMode === "function" ? (
              <div className="sc-switch-row">
                <span>Player mode</span>
                <motion.button type="button" whileTap={{ scale: 0.95 }} onClick={onToggleMode} className="sc-action-btn" style={{ height: 28 }}>
                  {playerMode === "embed" ? "Embed" : "Streamly"}
                </motion.button>
              </div>
            ) : null}
          </motion.div>
        ) : null}

        {page === "appearance" ? (
          <motion.div
            key="sc-appearance"
            initial={{ opacity: 0, x: 14 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 10 }}
            transition={{ duration: 0.16, ease: EASE }}
            className="sc-popup-stack sc-scroll"
            style={{ maxHeight: "56vh" }}
          >
            <BackHeader pageLabel="Player Appearance" onBack={() => onNavigate?.("root")} />
            <SwitchRow label="Ambient Mode" checked={ambientEnabled} onToggle={onToggleAmbient} />
            <div className="sc-section">
              <span className="sc-section-label">Icon Size</span>
              <Seg ariaLabel="Icon size" columns={3} options={ICON_SIZE_OPTIONS} value={iconSize} onChange={(v) => onChangeIconSize?.(v)} />
            </div>
            <div className="sc-section">
              <span className="sc-section-label">Subtitle Size</span>
              <Seg ariaLabel="Subtitle size" columns={4} options={sizeOptions} value={subtitleSize} onChange={(v) => onChangeSubtitleSize?.(v)} />
            </div>
            <div className="sc-section">
              <span className="sc-section-label">Subtitle Background</span>
              <Seg ariaLabel="Subtitle background" columns={4} options={bgOptions} value={subtitleBg} onChange={(v) => onChangeSubtitleBg?.(v)} />
            </div>
            <div className="sc-section">
              <span className="sc-section-label">Subtitle Position</span>
              <Seg ariaLabel="Subtitle position" columns={3} options={posOptions} value={subtitlePos} onChange={(v) => onChangeSubtitlePos?.(v)} />
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </PopupShell>
  );
}

export function CinemaAudioPopup({ rows = [], onPick }) {
  return (
    <PopupShell label="Audio options">
      <div className="sc-popup-stack">
        <div className="sc-popup-head">
          <span className="sc-popup-title">Audio</span>
          <span className="sc-popup-meta truncate">{rows.find((r) => r.selected)?.title || ""}</span>
        </div>
        <ScrollList scrollKey={`aud-${rows.find((r) => r.selected)?.key || ""}`}>
          {rows.length === 0 ? (
            <p className="sc-popup-empty">Only the source&apos;s original track is available.</p>
          ) : null}
          {rows.map((r) => (
            <OptionRow
              key={r.key}
              selected={r.selected}
              disabled={r.disabled}
              onSelect={() => onPick?.(r)}
              label={r.title}
              meta={r.sub}
            />
          ))}
        </ScrollList>
      </div>
    </PopupShell>
  );
}

export function CinemaSubtitlesPopup({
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
    <PopupShell label="Subtitles">
      <div className="sc-popup-stack sc-scroll" style={{ maxHeight: "58vh" }}>
        <div className="sc-popup-head">
          <span className="sc-popup-title">Subtitles</span>
          <span className="sc-popup-meta truncate">{fetching ? "Searching…" : currentLanguage || "Off"}</span>
        </div>

        {error ? (
          <p role="status" className="sc-note">
            {error}
          </p>
        ) : null}

        <ScrollList scrollKey={`sub-${currentLanguage || "off"}-${tracks.length}`}>
          <OptionRow selected={!currentLanguage} onSelect={() => onTurnOff?.()} label="Off" />
          {tracks.map((t) => (
            <OptionRow
              key={t.languageId || t.language}
              selected={t.language === currentLanguage}
              onSelect={() => onSelectTrack?.(t)}
              label={t.language}
            />
          ))}
          {!fetching && tracks.length === 0 ? (
            <p className="sc-popup-empty">No subtitles found for this title.</p>
          ) : null}
        </ScrollList>

        <div className="sc-popup-divider">
          <span className="sc-section-label">Live Preview</span>
          <div className="sc-sub-preview" aria-hidden="true">
            <motion.span
              layout
              transition={{ duration: 0.16, ease: EASE }}
              className={`sc-subtitle-pill sc-subtitle-pill--${
                bgIndex === 2 ? "solid" : bgIndex === 3 ? "outline" : bgIndex === 0 ? "none" : "glass"
              } sc-sub-${colorName}`}
              style={{ fontSize: sizeIndex === 0 ? 12 : sizeIndex === 2 ? 16 : sizeIndex === 3 ? 18 : 14, padding: "2px 8px" }}
            >
              Sample caption line
            </motion.span>
          </div>
        </div>

        <div className="sc-popup-divider">
          <span className="sc-section-label">Appearance</span>
          <Seg ariaLabel="Subtitle size" columns={4} options={sizeOptions} value={sizeIndex} onChange={(v) => onChangeSize?.(v)} />
          <Seg ariaLabel="Subtitle color" columns={4} options={COLOR_OPTIONS} value={colorName} onChange={(v) => onChangeColor?.(v)} />
          <Seg ariaLabel="Subtitle background" columns={4} options={bgOptions} value={bgIndex} onChange={(v) => onChangeBg?.(v)} />
          <Seg ariaLabel="Subtitle position" columns={3} options={positionOptions} value={positionIndex} onChange={(v) => onChangePosition?.(v)} />
        </div>
      </div>
    </PopupShell>
  );
}
