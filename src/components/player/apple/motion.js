/* Motion tokens for the Streamly v3 Studio Cinema player.
 * Crisp editorial deceleration and responsive tactile springs —
 * zero heavy blur morphs or sluggish liquid bounce.
 */

/** Studio-cinema deceleration curve shared by entrances and exits. */
export const LIQUID_EASE = [0.22, 1, 0.36, 1];

/** Crisp responsive spring for controls, chrome bars and panels. */
export const LIQUID_SPRING = {
  type: "spring",
  stiffness: 340,
  damping: 32,
  mass: 0.9,
};

/** Snappy spring for centre HUD indicators and drawer transitions. */
export const FLUID_MORPH_SPRING = {
  type: "spring",
  stiffness: 380,
  damping: 30,
  mass: 0.85,
};

/** Fast glide for segmented pills, active rows and scrubber knobs. */
export const PILL_GLIDE_SPRING = {
  type: "spring",
  stiffness: 420,
  damping: 34,
  mass: 0.8,
};

/** Tactile press/hover spring for transport buttons. */
export const BUTTON_LIQUID_SPRING = {
  type: "spring",
  stiffness: 440,
  damping: 28,
  mass: 0.72,
};

export const popupSurfaceVariants = {
  initial: (direction = 0) => ({
    opacity: 0,
    x: direction * 20,
    y: direction === 0 ? 12 : 4,
    scale: direction === 0 ? 0.96 : 0.98,
  }),
  animate: {
    opacity: 1,
    x: 0,
    y: 0,
    scale: 1,
    transition: {
      ...LIQUID_SPRING,
      opacity: { duration: 0.18, ease: LIQUID_EASE },
    },
  },
  exit: (direction = 0) => ({
    opacity: 0,
    x: direction * -16,
    y: direction === 0 ? 8 : 4,
    scale: 0.97,
    transition: { duration: 0.15, ease: LIQUID_EASE },
  }),
};

export const dropdownSurfaceVariants = {
  initial: { opacity: 0, y: -8, scale: 0.96 },
  animate: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: {
      ...LIQUID_SPRING,
      opacity: { duration: 0.16, ease: LIQUID_EASE },
    },
  },
  exit: {
    opacity: 0,
    y: -6,
    scale: 0.97,
    transition: { duration: 0.14, ease: LIQUID_EASE },
  },
};

export const drawerTabVariants = {
  enter: (direction) => ({
    opacity: 0,
    x: direction >= 0 ? 24 : -24,
  }),
  center: {
    opacity: 1,
    x: 0,
    transition: {
      ...LIQUID_SPRING,
      opacity: { duration: 0.18, ease: LIQUID_EASE },
    },
  },
  exit: (direction) => ({
    opacity: 0,
    x: direction >= 0 ? -20 : 20,
    transition: { duration: 0.14, ease: LIQUID_EASE },
  }),
};

export const liquidButtonMotion = {
  whileHover: { y: -1 },
  whileTap: { scale: 0.94 },
  transition: BUTTON_LIQUID_SPRING,
};

export const fadeSlideUpVariants = {
  initial: { opacity: 0, y: 12 },
  animate: {
    opacity: 1,
    y: 0,
    transition: { ...LIQUID_SPRING, opacity: { duration: 0.2, ease: LIQUID_EASE } },
  },
  exit: {
    opacity: 0,
    y: 8,
    transition: { duration: 0.15, ease: LIQUID_EASE },
  },
};

export const settingsPageVariants = {
  initial: (direction = 1) => ({
    opacity: 0,
    x: direction >= 0 ? 18 : -18,
  }),
  animate: {
    opacity: 1,
    x: 0,
    transition: { ...LIQUID_SPRING, opacity: { duration: 0.16, ease: LIQUID_EASE } },
  },
  exit: (direction = 1) => ({
    opacity: 0,
    x: direction >= 0 ? -16 : 16,
    transition: { duration: 0.14, ease: LIQUID_EASE },
  }),
};
