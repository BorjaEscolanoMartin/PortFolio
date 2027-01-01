import { gsap } from 'gsap';
import { ScrollToPlugin } from 'gsap/ScrollToPlugin';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { onSizeChange } from '../../lib/on-size-change';

gsap.registerPlugin(ScrollTrigger, ScrollToPlugin);

export interface GlideOptions {
  /** In seconds. */
  duration: number;
  /** Before it starts, in seconds. */
  delay?: number;
  ease: string;
  /** Once it is there; not if it is cut. */
  onDone: () => void;
}

/** Where the page is in a section, while it is followed. */
export interface TourScroll {
  /** The share of the section that has been scrolled, from 0 to 1. */
  progress(): number;
  /** The same, but going on below 0 before the section and over 1 after it. */
  offset(): number;
  /** How many pixels it scrolls in the section. */
  length(): number;
  /** Whether the section is all that is seen. */
  isInside(): boolean;
  /** Whether some of the section is seen. */
  isVisible(): boolean;
  /** The share of the section where the page would be after something moves it, below 0 before the section and over 1 after it. The page does not move. */
  shareAfter(move: () => void): number;
  /** Puts the page at a share of the section, at once. */
  place(progress: number): void;
  /** Takes the page to a share of the section little by little; the function that it returns cuts it. */
  glide(progress: number, options: GlideOptions): () => void;
  stop(): void;
}

/**
 * Follows the scroll of the page through a section: calls back on every change, but not while it is being created,
 * and says whether the page has been put there at once, which nothing that goes after it should show as a movement,
 * and the share of the section that it has moved since the frame before, also out of it.
 * When the size of the window changes, or the height of what is around the section, it leaves the page at the same share of the section,
 * or at the one that `finishMovement` gives: where what was moving the page was taking it.
 */
export function followScroll(root: HTMLElement, onMove: (isAtOnce: boolean, step: number) => void, finishMovement: () => number | null = () => null): TourScroll {
  let isCreated = false;
  let isMeasuring = false;
  /** While the page is not yet back in its place. */
  let isKeeping = false;
  let isPlacing = false;
  const trigger = ScrollTrigger.create({
    trigger: root,
    start: 'top top',
    end: 'bottom bottom',
    onUpdate: () => {
      // To measure, ScrollTrigger takes the page to the top and back: those are not places where it has been.
      if (isCreated && !isMeasuring && !isKeeping && !isPlacing) onMove(false, step());
    },
  });
  // It measures with the window of its last refresh, which may have changed since.
  ScrollTrigger.refresh();
  isCreated = true;

  /** Where the page was before the change of size, which can move it too. */
  let seen = scrollY;
  /** And in the frame before that one: the scroll is told once in each. */
  let seenBefore = seen;
  let forgetting = 0;
  const see = () => {
    seenBefore = seen;
    seen = scrollY;
    // A page that stops here tells nothing more, and what it has moved must not be told again later. ScrollTrigger can take one frame.
    cancelAnimationFrame(forgetting);
    forgetting = requestAnimationFrame(() => {
      forgetting = requestAnimationFrame(() => {
        seenBefore = seen;
      });
    });
  };
  /** ScrollTrigger may tell it before `see` has heard of it, or after. */
  function step() {
    const now = scrollY;
    return (now === seen ? seen - seenBefore : now - seen) / length();
  }

  /** The section, before it is measured. */
  let measured = { start: 0, end: 0 };
  const isElsewhere = ({ start, end }: typeof measured) => trigger.start !== start || trigger.end !== end;
  const startMeasuring = () => {
    isMeasuring = true;
    measured = { start: trigger.start, end: trigger.end };
  };
  const endMeasuring = () => {
    isMeasuring = false;
    // What it has measured can give another progress without the page having moved.
    if (!isKeeping) onMove(isElsewhere(measured), step());
  };

  const length = () => trigger.end - trigger.start;
  const pixelOf = (progress: number) => trigger.start + progress * length();

  /** A page with `scroll-behavior: smooth` would animate each step again. */
  const { style } = document.documentElement;
  let pageBehavior: string | null = null;
  function stepAtOnce() {
    if (pageBehavior !== null || getComputedStyle(document.documentElement).scrollBehavior !== 'smooth') return;
    pageBehavior = style.scrollBehavior;
    style.scrollBehavior = 'auto';
  }
  function giveBehaviorBack() {
    if (pageBehavior === null) return;
    style.scrollBehavior = pageBehavior;
    pageBehavior = null;
  }

  function glide(progress: number, { duration, delay = 0, ease, onDone }: GlideOptions) {
    stepAtOnce();
    const tween = gsap.to(window, {
      scrollTo: { y: pixelOf(progress), autoKill: false },
      duration,
      delay,
      ease,
      onComplete: () => {
        giveBehaviorBack();
        onDone();
      },
    });
    return () => {
      tween.kill();
      giveBehaviorBack();
    };
  }

  const isInside = () => seen >= trigger.start && seen <= trigger.end;
  const isVisible = () => seen > trigger.start - innerHeight && seen < trigger.end + innerHeight;

  function place(progress: number) {
    isPlacing = true;
    scrollTo({ top: pixelOf(progress), behavior: 'instant' });
    ScrollTrigger.update();
    isPlacing = false;
    see();
    // It is not the page that has moved.
    seenBefore = seen;
    if (!isKeeping) onMove(true, 0);
  }

  function shareAfter(move: () => void) {
    const { scrollX: left, scrollY: top } = window;
    move();
    const share = (scrollY - trigger.start) / length();
    // Before anything is drawn or told.
    scrollTo({ left, top, behavior: 'instant' });
    return share;
  }

  /** Measures again with the page at the same share of the section, if it was in it. */
  function keep(isResized: boolean) {
    const { progress, start, end } = trigger;
    const wasInside = isInside();
    isKeeping = true;
    ScrollTrigger.refresh();
    // What changes below the section leaves everything where it was, also what is moving the page.
    const isMoved = isElsewhere({ start, end });
    const destination = isMoved || isResized ? finishMovement() : null;
    if (destination !== null) place(destination);
    else if (isMoved && wasInside) place(progress);
    isKeeping = false;
    onMove(isResized || isMoved, step());
  }
  const keepResized = () => keep(true);

  // Chrome also moves the page when something above it grows, and it would be moved twice.
  const pageAnchor = root.style.overflowAnchor;
  root.style.overflowAnchor = 'none';
  addEventListener('scroll', see, { passive: true });
  addEventListener('resize', keepResized);
  const stopWatching = onSizeChange(document.body, () => keep(false));
  ScrollTrigger.addEventListener('refreshInit', startMeasuring);
  ScrollTrigger.addEventListener('refresh', endMeasuring);

  return {
    progress: () => trigger.progress,
    offset: () => (scrollY - trigger.start) / length(),
    length,
    isInside,
    isVisible,
    shareAfter,
    place,
    glide,
    stop() {
      removeEventListener('scroll', see);
      cancelAnimationFrame(forgetting);
      removeEventListener('resize', keepResized);
      stopWatching();
      ScrollTrigger.removeEventListener('refreshInit', startMeasuring);
      ScrollTrigger.removeEventListener('refresh', endMeasuring);
      trigger.kill();
      root.style.overflowAnchor = pageAnchor;
    },
  };
}
