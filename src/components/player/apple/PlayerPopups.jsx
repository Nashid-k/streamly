import { AnimatePresence, motion } from "framer-motion";
import { Check, ChevronLeft, ChevronRight } from "lucide-react";
import { useRef, useState } from "react";
import {
  BUTTON_LIQUID_SPRING,
  FLUID_MORPH_SPRING,
  PILL_GLIDE_SPRING,
  popupSurfaceVariants,
  settingsPageVariants,
} from "./motion";

/* ── Shared shell ─────────────────────────────────────────────────────────── */

function PopupShell({ label, direction, children }) {
  return (
    <motion.div
      layout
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
      className="liquid-glass pointer-events-auto w-72 rounded-xl p-gutter-lg overflow-hidden"
    >
      <div className="relative">{children}</div>
    </motion.div>
  );
}

function OptionRow({ selected, onSelect, label, meta, disabled }) {
  return (
    <motion.button
      type="button"
      whileHover={{ x: selected ? 0 : 2 }}
      whileTap={{ scale: 0.97 }}
      transition={BUTTON_LIQUID_SPRING}
      disabled={disabled}
      onClick={disabled ? undefined : onSelect}
      aria-pressed={selected}
      className={`relative w-full px-gutter-sm py-1.5 rounded-md flex items-center justify-between gap-2 font-label text-label-sm transition-colors ${
        disabled ? "opacity-45 cursor-not-allowed" : "cursor-pointer"
      } ${
        selected
          ? "text-dark-surface-container-lowest"
          : "text-dark-on-surface hover:bg-dark-surface-bright/40"
      }`}
    >
      {selected ? (
        <motion.span
          layoutId={`apple-opt-pill-${label}`}
          transition={PILL_GLIDE_SPRING}
          className="absolute inset-0 rounded-md bg-dark-on-surface shadow-sm"
        />
      ) : null}
      <span className="relative z-10 truncate text-left">{label}</span>
      <span className="relative z-10 flex items-center gap-1 shrink-0">
        {meta ? <span className="opacity-70">{meta}</span> : null}
        {selected ? <Check size={15} aria-hidden="true" /> : null}
      </span>
    </motion.button>
  );
}

function Seg({ options, value, onChange, ariaLabel, columns = 4 }) {
  const gridClass = columns === 3 ? "grid-cols-3" : columns === 2 ? "grid-cols-2" : "grid-cols-4";
  return (
    <div className={`glass-track p-1 rounded-full grid ${gridClass} gap-1`} role="radiogroup" aria-label={ariaLabel}>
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
            className={`relative py-1 rounded-full font-label text-label-sm transition-colors cursor-pointer ${
              active
                ? "text-dark-surface-container-lowest"
                : "text-dark-on-surface hover:bg-dark-surface-bright/40"
            }`}
          >
            {active ? (
              <motion.span
                layoutId={`apple-seg-pill-${ariaLabel}`}
                transition={PILL_GLIDE_SPRING}
                className="absolute inset-0 rounded-full bg-dark-on-surface shadow-sm"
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
    <div className="glass-track px-gutter-md py-1.5 rounded-lg flex items-center justify-between">
      <span className="font-label text-label-sm text-dark-on-surface">{label}</span>
      <motion.button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        whileTap={{ scale: 0.92 }}
        onClick={onToggle}
        className={`w-10 h-6 rounded-full p-0.5 flex items-center transition-colors duration-200 cursor-pointer ${
          checked ? "bg-apple-green justify-end" : "bg-dark-surface-bright justify-start"
        }`}
      >
        <motion.span
          layout
          transition={PILL_GLIDE_SPRING}
          className="w-5 h-5 rounded-full bg-dark-on-surface shadow"
        />
      </motion.button>
    </div>
  );
}

function BackHeader({ pageLabel, onBack, meta }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <motion.button
        type="button"
        whileHover={{ x: -2 }}
        whileTap={{ scale: 0.96 }}
        transition={BUTTON_LIQUID_SPRING}
        onClick={onBack}
        className="flex items-center gap-1 text-dark-on-surface-variant hover:text-dark-on-surface font-label text-label-sm w-fit cursor-pointer rounded-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-dark-primary"
      >
        <ChevronLeft size={16} aria-hidden="true" />
        <span>Settings</span>
        <span className="text-dark-on-surface font-medium ml-1 truncate">· {pageLabel}</span>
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
  autoplay = true,
  onToggleAutoplay,
  subtitleSize,
  subtitleBg,
  sizeOptions = [],
  onChangeSubtitleSize,
  bgOptions = [],
  onChangeSubtitleBg,
  ambientEnabled = false,
  onToggleAmbient,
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

  const aspectLabel = aspectOptions[aspectRatioIndex]?.short || aspectOptions[aspectRatioIndex]?.name || "";
  const summary = `${qualityValue} · ${Number(playbackRate).toFixed(2)}×`;

  const rootRows = [
    { id: "quality", label: "Quality", value: qualityValue },
    { id: "source", label: "Source", value: sources.find((s) => s.key === activeSourceKey)?.label || "Auto" },
    { id: "playback", label: "Playback Control", value: `${Number(playbackRate).toFixed(2)}× · ${aspectLabel}` },
    {
      id: "appearance",
      label: "Player Appearance",
      value: ambientEnabled ? "Glass" : "Minimal",
    },
    {
      id: "subtitles",
      label: "Subtitles",
      value: subtitleSize === "off" ? "Off" : "Customize",
      action: onOpenSubtitles,
    },
    { id: "audio", label: "Audio", value: "Tracks", action: onOpenAudio },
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
            className="flex flex-col gap-gutter-sm"
          >
            <div className="flex items-center justify-between px-1">
              <span className="font-label text-label-lg text-dark-on-surface">Settings</span>
              <span className="font-mono text-mono-time text-dark-on-surface-variant tabular-nums">
                {summary}
              </span>
            </div>

            <div className="glass-track p-1 rounded-lg flex flex-col gap-0.5">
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
                    className={`relative w-full px-gutter-sm py-2 rounded-md flex items-center justify-between gap-2 font-label text-label-sm transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-dark-primary ${
                      isHighlighted
                        ? "text-dark-surface-container-lowest"
                        : "text-dark-on-surface"
                    }`}
                  >
                    {isHighlighted ? (
                      <motion.span
                        layoutId="apple-settings-highlight"
                        transition={PILL_GLIDE_SPRING}
                        className="absolute inset-0 rounded-md bg-dark-on-surface shadow-sm"
                      />
                    ) : null}
                    <span className="relative z-10 shrink-0">{row.label}</span>
                    <span
                      className={`relative z-10 flex items-center gap-1 min-w-0 ${
                        isHighlighted ? "opacity-80" : "text-dark-on-surface-variant"
                      }`}
                    >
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
            className="flex flex-col gap-gutter-sm"
          >
            <BackHeader pageLabel="Quality" onBack={() => navigate("root")} meta={qualityValue} />
            <div className="glass-track p-1 rounded-lg flex flex-col gap-0.5">
              <OptionRow
                selected={autoLevel !== false}
                onSelect={() => onPickAuto?.()}
                label="Auto"
                meta="Adapts"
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
            </div>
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
            className="flex flex-col gap-gutter-sm"
          >
            <BackHeader pageLabel="Source" onBack={() => navigate("root")} />
            <div className="glass-track p-1 rounded-lg flex flex-col gap-0.5">
              {sources.map((s) => (
                <OptionRow
                  key={s.key}
                  selected={s.key === activeSourceKey}
                  onSelect={() => onPickSource?.(s.key)}
                  label={s.label}
                  meta={s.tag}
                />
              ))}
            </div>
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
            className="flex flex-col gap-gutter-sm"
          >
            <BackHeader pageLabel="Playback Control" onBack={() => navigate("root")} />

            <div className="flex flex-col gap-1">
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

            <div className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-dark-on-surface-variant">
                Aspect Ratio
              </span>
              <Seg
                ariaLabel="Aspect ratio"
                columns={2}
                options={aspectOptions.map((a) => ({ value: a.index, label: a.short || a.name }))}
                value={aspectRatioIndex}
                onChange={(v) => onPickAspect?.(v)}
              />
            </div>

            <SwitchRow label="Autoplay next episode" checked={autoplay} onToggle={onToggleAutoplay} />

            {typeof onToggleMode === "function" ? (
              <div className="glass-track px-gutter-md py-1.5 rounded-lg flex items-center justify-between gap-2">
                <span className="font-label text-label-sm text-dark-on-surface">Player mode</span>
                <button
                  type="button"
                  onClick={onToggleMode}
                  className="font-label text-label-sm px-gutter-sm py-0.5 rounded-full bg-dark-surface-bright/60 hover:bg-dark-surface-bright text-dark-on-surface cursor-pointer"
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
            className="flex flex-col gap-gutter-sm"
          >
            <BackHeader pageLabel="Player Appearance" onBack={() => navigate("root")} />

            <SwitchRow label="Ambient Mode" checked={ambientEnabled} onToggle={onToggleAmbient} />

            <div className="flex flex-col gap-1">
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

            <div className="flex flex-col gap-1">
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
      <div className="flex flex-col gap-gutter-sm">
        <div className="flex items-center justify-between px-1">
          <span className="font-label text-label-lg text-dark-on-surface">Audio</span>
          <span className="font-mono text-mono-time text-dark-on-surface-variant">
            {rows.find((r) => r.selected)?.title || ""}
          </span>
        </div>
        <div className="glass-track p-1 rounded-lg flex flex-col gap-0.5">
          {rows.length === 0 ? (
            <p className="px-2 py-1.5 font-label text-label-sm text-dark-on-surface-variant">
              Only the source&apos;s original track is available.
            </p>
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
        </div>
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
  bgIndex,
  bgOptions = [],
  onChangeBg,
  onSelectTrack,
  onTurnOff,
}) {
  return (
    <PopupShell label="Subtitles" direction={direction}>
      <div className="flex flex-col gap-gutter-sm">
        <div className="flex items-center justify-between px-1">
          <span className="font-label text-label-lg text-dark-on-surface">Subtitles</span>
          <span className="font-mono text-mono-time text-dark-on-surface-variant">
            {fetching ? "Searching…" : currentLanguage || "Off"}
          </span>
        </div>

        {error ? (
          <p role="status" className="px-2 font-label text-label-sm text-dark-error">
            {error}
          </p>
        ) : null}

        <div className="glass-track p-1 rounded-lg flex flex-col gap-0.5 max-h-40 overflow-y-auto">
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
            <p className="px-2 py-1.5 font-label text-label-sm text-dark-on-surface-variant">
              No subtitles found for this title.
            </p>
          ) : null}
        </div>

        <div className="flex flex-col gap-1">
          <span className="font-label text-label-sm text-dark-on-surface-variant">Size</span>
          <Seg
            ariaLabel="Subtitle size"
            options={sizeOptions}
            value={sizeIndex}
            onChange={(v) => onChangeSize?.(v)}
          />
        </div>

        <div className="flex flex-col gap-1">
          <span className="font-label text-label-sm text-dark-on-surface-variant">Background</span>
          <Seg
            ariaLabel="Subtitle background"
            options={bgOptions}
            value={bgIndex}
            onChange={(v) => onChangeBg?.(v)}
          />
        </div>
      </div>
    </PopupShell>
  );
}
