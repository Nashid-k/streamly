/* ==========================================================================
   Streamly v3 — Motion Language (Framer Motion 13)
   Crisp, architectural physics inspired by diddydesign.com.
   No bouncy Apple springiness.
   ========================================================================== */

export const EASE_EDITORIAL = [0.22, 1, 0.36, 1];
export const EASE_EXIT = [0.4, 0, 1, 1];

export const SPRING_SNAPPY = {
  type: "spring",
  stiffness: 420,
  damping: 36,
  mass: 0.9,
};

export const SPRING_GLIDE = {
  type: "spring",
  stiffness: 300,
  damping: 34,
  mass: 1,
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

export const fadeUpItem = {
  hidden: { opacity: 0, y: 14 },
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
