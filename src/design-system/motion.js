/* ==========================================================================
   Streamly v3 — Motion Language (Framer Motion 13)
   Crisp, architectural physics inspired by diddydesign.com.
   Used across route transitions, cards, tabs, modals, shelves, and buttons.
   ========================================================================== */

export const EASE_EDITORIAL = [0.22, 1, 0.36, 1];
export const EASE_EXIT = [0.4, 0, 1, 1];

export const SPRING_SNAPPY = {
  type: "spring",
  stiffness: 440,
  damping: 36,
  mass: 0.85,
};

export const SPRING_TACTILE = {
  type: "spring",
  stiffness: 520,
  damping: 30,
  mass: 0.6,
};

export const SPRING_GLIDE = {
  type: "spring",
  stiffness: 300,
  damping: 34,
  mass: 1,
};

export const TAP_PRESS = { scale: 0.965 };
export const TAP_BUTTON = { scale: 0.97 };
export const HOVER_CARD_LIFT = { y: -4 };

export const VIEWPORT_ONCE = {
  once: true,
  amount: 0.12,
};

export const staggerContainer = {
  hidden: {},
  show: {
    transition: {
      staggerChildren: 0.045,
      delayChildren: 0.04,
    },
  },
};

export const staggerFast = {
  hidden: {},
  show: {
    transition: {
      staggerChildren: 0.028,
      delayChildren: 0.02,
    },
  },
};

export const fadeUpItem = {
  hidden: { opacity: 0, y: 16 },
  show: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.42, ease: EASE_EDITORIAL },
  },
};

export const fadeInFast = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { duration: 0.24, ease: EASE_EDITORIAL },
  },
};

export const scaleInItem = {
  hidden: { opacity: 0, scale: 0.95, y: 8 },
  show: {
    opacity: 1,
    scale: 1,
    y: 0,
    transition: { duration: 0.32, ease: EASE_EDITORIAL },
  },
};

export const pageVariants = {
  initial: { opacity: 0, y: 10 },
  animate: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.36, ease: EASE_EDITORIAL },
  },
  exit: {
    opacity: 0,
    y: -6,
    transition: { duration: 0.18, ease: EASE_EXIT },
  },
};

export const modalBackdropVariants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { duration: 0.22, ease: EASE_EDITORIAL } },
  exit: { opacity: 0, transition: { duration: 0.16, ease: EASE_EXIT } },
};

export const modalPanelVariants = {
  hidden: { opacity: 0, scale: 0.95, y: 14 },
  visible: {
    opacity: 1,
    scale: 1,
    y: 0,
    transition: SPRING_SNAPPY,
  },
  exit: {
    opacity: 0,
    scale: 0.97,
    y: 8,
    transition: { duration: 0.16, ease: EASE_EXIT },
  },
};
