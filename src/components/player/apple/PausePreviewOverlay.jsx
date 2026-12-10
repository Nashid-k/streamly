import { motion } from "framer-motion";
import { Play } from "lucide-react";
import { LIQUID_EASE, LIQUID_SPRING, liquidButtonMotion } from "./motion";
import { CinemaImage } from "./CinemaImage";

function fmt(seconds) {
  const s = Math.max(0, Math.floor(Number(seconds) || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return h > 0
    ? `${h}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`
    : `${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
}

/* Idle pause screen ("You're watching…") shown after the viewer leaves a paused
   title alone. */
export function PausePreviewOverlay({
  title,
  metaLabel,
  synopsis,
  director,
  imageUrl,
  chapterTitle,
  currentSeconds,
  duration,
  qualityLabel,
  audioLabel,
  onResume,
  onDismissToControls,
}) {
  const progressPercent = duration > 0 ? Math.min(100, Math.max(0, (currentSeconds / duration) * 100)) : 0;

  return (
    <motion.div
      role="dialog"
      aria-label={`Paused preview: ${title}`}
      initial={{ opacity: 0, scale: 1.02 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 1.015 }}
      transition={{ duration: 0.48, ease: LIQUID_EASE }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onDismissToControls?.();
      }}
      className="absolute inset-0 z-50 bg-gradient-to-r from-dark-surface-container-lowest/92 via-dark-surface-container-lowest/72 to-dark-surface-container-lowest/45 backdrop-blur-md flex items-center px-12 py-section cursor-pointer"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[1080px] mx-auto grid grid-cols-1 md:grid-cols-12 gap-10 items-center cursor-default"
      >
        <motion.div
          initial={{ opacity: 0, x: -24, y: 18, filter: "blur(12px)" }}
          animate={{ opacity: 1, x: 0, y: 0, filter: "blur(0px)" }}
          exit={{ opacity: 0, x: -20, y: 12, filter: "blur(10px)" }}
          transition={{
            ...LIQUID_SPRING,
            opacity: { duration: 0.44, ease: LIQUID_EASE },
            filter: { duration: 0.48, ease: LIQUID_EASE },
          }}
          className="md:col-span-7 flex flex-col gap-4"
        >
          <p className="font-label text-label-lg text-dark-primary tracking-wide">You&apos;re watching</p>

          <h2 className="font-display text-[44px] leading-[50px] tracking-[-0.6px] font-bold text-dark-on-surface text-balance">
            {title}
          </h2>

          <div className="flex flex-wrap items-center gap-2 font-label text-label-lg text-dark-on-surface-variant">
            {metaLabel ? <span>{metaLabel}</span> : null}
            {qualityLabel ? (
              <>
                <span aria-hidden="true">·</span>
                <span>{qualityLabel}</span>
              </>
            ) : null}
            {audioLabel ? (
              <>
                <span aria-hidden="true">·</span>
                <span>{audioLabel}</span>
              </>
            ) : null}
          </div>

          {synopsis ? (
            <p className="font-body text-body-md text-dark-on-surface/85 max-w-xl leading-relaxed text-pretty line-clamp-3">
              {synopsis}
            </p>
          ) : null}

          <div className="flex flex-col gap-2 max-w-md pt-1">
            <div className="flex items-center justify-between font-mono text-mono-time text-dark-on-surface-variant tabular-nums">
              <span className="font-label text-label-sm text-dark-on-surface/90">{chapterTitle}</span>
              <span>
                {fmt(currentSeconds)} / {fmt(duration)}
              </span>
            </div>
            <div className="relative h-1.5 w-full rounded-full bg-dark-surface-bright/60 overflow-hidden">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${progressPercent}%` }}
                transition={{ duration: 0.7, ease: LIQUID_EASE }}
                className="absolute inset-y-0 left-0 rounded-full bg-dark-primary"
              />
            </div>
          </div>

          <div className="flex items-center gap-gutter-lg pt-2">
            <motion.button
              type="button"
              {...liquidButtonMotion}
              onClick={onResume}
              className="px-6 py-3 rounded-full bg-dark-on-surface text-dark-surface-container-lowest font-headline text-title-md flex items-center gap-2 shadow-xl cursor-pointer whitespace-nowrap"
            >
              <Play size={24} fill="currentColor" aria-hidden="true" />
              <span>Resume Watching</span>
            </motion.button>

            <motion.button
              type="button"
              {...liquidButtonMotion}
              onClick={onDismissToControls}
              className="liquid-glass px-5 py-3 rounded-full font-label text-label-lg text-dark-on-surface cursor-pointer whitespace-nowrap"
            >
              Show Controls
            </motion.button>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, x: 28, scale: 0.94, filter: "blur(12px)" }}
          animate={{ opacity: 1, x: 0, scale: 1, filter: "blur(0px)" }}
          exit={{ opacity: 0, x: 22, scale: 0.95, filter: "blur(10px)" }}
          transition={{
            ...LIQUID_SPRING,
            delay: 0.08,
            opacity: { duration: 0.52, ease: LIQUID_EASE },
            filter: { duration: 0.56, ease: LIQUID_EASE },
          }}
          className="hidden md:flex md:col-span-5 flex-col gap-3"
        >
          <div className="liquid-glass rounded-xl p-2.5 shadow-2xl">
            <div className="relative w-full aspect-video rounded-lg overflow-hidden">
              <CinemaImage
                src={imageUrl}
                alt={chapterTitle}
                fallbackTitle={chapterTitle}
                className="w-full h-full object-cover saturate-[1.12] brightness-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-dark-surface-container-lowest/75 via-transparent to-transparent pointer-events-none" />
              <div className="absolute bottom-3 left-3 right-3 flex items-end justify-between">
                <div>
                  <span className="font-label text-label-sm text-dark-primary block">Paused</span>
                  <span className="font-headline text-title-md text-dark-on-surface">{chapterTitle}</span>
                </div>
                <span className="font-mono text-mono-time text-dark-on-surface/90 tabular-nums">
                  -{fmt(Math.max(0, duration - currentSeconds))}
                </span>
              </div>
            </div>
          </div>

          <p className="font-label text-label-sm text-dark-on-surface-variant/75 text-right px-1">
            {director ? `Directed by ${director} · ` : ""}Press Space to resume
          </p>
        </motion.div>
      </div>
    </motion.div>
  );
}

export default PausePreviewOverlay;
