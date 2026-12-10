/* Motion tokens for the Apple-TV player surface.
 *
 * Ported verbatim from `new-player-ui-ux/src/lib/motion.ts`. The design was
 * authored against the `motion` package; this app ships `framer-motion`, which
 * exposes the same `motion` / `AnimatePresence` API, so only the import specifier
 * differs.
 */

/** Apple tvOS / oily-water deceleration curve shared by entrances and exits. */
export const LIQUID_EASE = [0.32, 0.72, 0, 1];

/** Viscous, oily-water spring physics. */
export const LIQUID_SPRING = {
  type: "spring",
  stiffness: 175,
  damping: 24,
  mass: 1.15,
};

/** Livelier spring for centre HUD orbs, skip waves and sheet morphs. */
export const FLUID_MORPH_SPRING = {
  type: "spring",
  stiffness: 210,
  damping: 25,
  mass: 1.05,
};

/** Mercury-droplet glide for segmented pills, active rows and knobs. */
export const PILL_GLIDE_SPRING = {
  type: "spring",
  stiffness: 265,
  damping: 27,
  mass: 0.92,
};

/** Tactile pillowy button micro-interaction spring. */
export const BUTTON_LIQUID_SPRING = {
  type: "spring",
  stiffness: 300,
  damping: 22,
  mass: 0.82,
};

export const popupSurfaceVariants = {
  initial: (direction = 0) => ({
    opacity: 0,
    x: direction * 26,
    y: direction === 0 ? 24 : 8,
    scale: direction === 0 ? 0.89 : 0.95,
    filter: "blur(12px)",
  }),
  animate: {
    opacity: 1,
    x: 0,
    y: 0,
    scale: 1,
    filter: "blur(0px)",
    transition: {
      ...LIQUID_SPRING,
      opacity: { duration: 0.34, ease: LIQUID_EASE },
      filter: { duration: 0.38, ease: LIQUID_EASE },
    },
  },
  exit: (direction = 0) => ({
    opacity: 0,
    x: direction * -22,
    y: direction === 0 ? 18 : 6,
    scale: direction === 0 ? 0.91 : 0.95,
    filter: "blur(10px)",
    transition: { duration: 0.3, ease: LIQUID_EASE },
  }),
};

export const dropdownSurfaceVariants = {
  initial: { opacity: 0, y: -18, scale: 0.88, filter: "blur(12px)" },
  animate: {
    opacity: 1,
    y: 0,
    scale: 1,
    filter: "blur(0px)",
    transition: {
      ...LIQUID_SPRING,
      opacity: { duration: 0.32, ease: LIQUID_EASE },
      filter: { duration: 0.36, ease: LIQUID_EASE },
    },
  },
  exit: {
    opacity: 0,
    y: -16,
    scale: 0.9,
    filter: "blur(10px)",
    transition: { duration: 0.28, ease: LIQUID_EASE },
  },
};

export const drawerTabVariants = {
  enter: (direction) => ({
    opacity: 0,
    x: direction >= 0 ? 36 : -36,
    scale: 0.985,
    filter: "blur(8px)",
  }),
  center: {
    opacity: 1,
    x: 0,
    scale: 1,
    filter: "blur(0px)",
    transition: {
      ...LIQUID_SPRING,
      opacity: { duration: 0.32, ease: LIQUID_EASE },
      filter: { duration: 0.34, ease: LIQUID_EASE },
    },
  },
  exit: (direction) => ({
    opacity: 0,
    x: direction >= 0 ? -32 : 32,
    scale: 0.985,
    filter: "blur(8px)",
    transition: { duration: 0.28, ease: LIQUID_EASE },
  }),
};

export const settingsPageVariants = {
  enter: (direction) => ({
    opacity: 0,
    x: direction >= 0 ? 40 : -40,
    scale: 0.97,
    filter: "blur(6px)",
  }),
  center: {
    opacity: 1,
    x: 0,
    scale: 1,
    filter: "blur(0px)",
    transition: {
      ...FLUID_MORPH_SPRING,
      opacity: { duration: 0.3, ease: LIQUID_EASE },
      filter: { duration: 0.32, ease: LIQUID_EASE },
    },
  },
  exit: (direction) => ({
    opacity: 0,
    x: direction >= 0 ? -34 : 34,
    scale: 0.97,
    filter: "blur(6px)",
    transition: { duration: 0.26, ease: LIQUID_EASE },
  }),
};

export const liquidButtonMotion = {
  whileHover: { scale: 1.075 },
  whileTap: { scale: 0.91 },
  transition: BUTTON_LIQUID_SPRING,
};

export const liquidRowTap = {
  whileHover: { x: 2.5 },
  whileTap: { scale: 0.975 },
  transition: BUTTON_LIQUID_SPRING,
};
