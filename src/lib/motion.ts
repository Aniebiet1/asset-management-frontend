import type { Transition, Variants } from "framer-motion";

/**
 * The app's one motion vocabulary. Everything inside the shell that moves uses these, so timing
 * and easing can't drift page by page. All of it is feedback (content arriving, a row updating),
 * never decoration; MotionConfig in main.tsx honours prefers-reduced-motion for the whole tree.
 */

/** Short enough that nothing waits on it, long enough to register as movement. */
export const DURATION = { fast: 0.12, base: 0.16, slow: 0.3 } as const;

export const EASE_OUT: Transition["ease"] = [0.16, 1, 0.3, 1];

/** Page content entering after a route change. Enter only: an exit would hold the old page on
 * screen for a beat, which reads as lag, not polish. */
export const pageEnter: Variants = {
  initial: { opacity: 0, y: 6 },
  animate: { opacity: 1, y: 0, transition: { duration: DURATION.base, ease: EASE_OUT } },
};

/** A block of content (a card body, a result panel) replacing a skeleton. */
export const fadeRise: Variants = {
  initial: { opacity: 0, y: 4 },
  animate: { opacity: 1, y: 0, transition: { duration: DURATION.base, ease: EASE_OUT } },
  exit: { opacity: 0, transition: { duration: DURATION.fast } },
};

/** A bar or meter growing to its value once, when the chart first draws. */
export const barGrow: Transition = { duration: DURATION.slow, ease: EASE_OUT };

/** Rows past this index render in place; only the first screenful staggers. */
export const STAGGER_LIMIT = 12;

/** Inline style for CSS-driven row entrances (tables, where a motion component per row is
 * overkill). Pairs with the `.row-enter` class in index.css. */
export function rowEnterStyle(index: number): { animationDelay: string } | undefined {
  if (index >= STAGGER_LIMIT) return undefined;
  return { animationDelay: `${index * 15}ms` };
}
