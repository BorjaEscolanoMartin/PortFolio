import { gsap } from 'gsap';
import { ScrollToPlugin } from 'gsap/ScrollToPlugin';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { onSizeChange } from '../../lib/on-size-change';

gsap.registerPlugin(ScrollTrigger, ScrollToPlugin);

export interface GlideOptions {
  /** In seconds. */
  duration: number;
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
  /** Puts the page at a share of the section, at once. */
  place(progress: number): void;
  /** Takes the page to a share of the section little by little; the function that it returns cuts it. */
  glide(progress: number, options: GlideOptions): () => void;
  stop(): void;
}

/**
 * Follows the scroll of the page through a section: calls back on every change, but not while it is being created.
 * When the size of the window changes, or the height of what is around the section, it leaves the page at the same share of the section,
 * or at the one that `finishMovement` gives: where what was moving the page was taking it.
 */
export function followScroll(root: HTMLElement, onMove: () => void, finishMovement: () => number | null = () => null): TourScroll {
  let isCreated = false;
  let isMeasuring = false;
  /** While the page is not yet back in its place. */
  let isKeeping = false;
  const trigger = ScrollTrigger.create({
    trigger: root,
    start: 'top top',
    end: 'bottom bottom',
    onUpdate: () => {
      // To measure, ScrollTrigger takes the page to the top and back: those are not places where it has been.
      if (isCreated && !isMeasuring && !isKeeping) onMove();
    },
  });
  // It measures with the window of its last refresh, which may have changed since.
  ScrollTrigger.refresh();
  isCreated = true;

  /** Where the page was before the change of size, which can move it too. */
  let seen = scrollY;
  const see = () => {
    seen = scrollY;
  };

  const startMeasuring = () => {
    isMeasuring = true;
  };
  const endMeasuring = () => {
    isMeasuring = false;
    // What it has measured can give another progress without the page having moved.
    if (!isKeeping) onMove();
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

  function glide(progress: number, { duration, ease, onDone }: GlideOptions) {
    stepAtOnce();
    const tween = gsap.to(window, {
      scrollTo: { y: pixelOf(progress), autoKill: false },
      duration,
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

  function place(progress: number) {
    scrollTo({ top: pixelOf(progress), behavior: 'instant' });
    ScrollTrigger.update();
    see();
  }

  /** Measures again with the page at the same share of the section, if it was in it. */
  function keep() {
    const { progress, start, end } = trigger;
    const wasInside = isInside();
    isKeeping = true;
    ScrollTrigger.refresh();
    // What changes below the section leaves everything where it was, also what is moving the page.
    if (trigger.start !== start || trigger.end !== end) {
      const destination = finishMovement();
      if (destination !== null) place(destination);
      else if (wasInside) place(progress);
    }
    isKeeping = false;
    onMove();
  }

  // Chrome also moves the page when something above it grows, and it would be moved twice.
  const pageAnchor = root.style.overflowAnchor;
  root.style.overflowAnchor = 'none';
  addEventListener('scroll', see, { passive: true });
  addEventListener('resize', keep);
  const stopWatching = onSizeChange(document.body, keep);
  ScrollTrigger.addEventListener('refreshInit', startMeasuring);
  ScrollTrigger.addEventListener('refresh', endMeasuring);

  return {
    progress: () => trigger.progress,
    offset: () => (scrollY - trigger.start) / length(),
    length,
    isInside,
    place,
    glide,
    stop() {
      removeEventListener('scroll', see);
      removeEventListener('resize', keep);
      stopWatching();
      ScrollTrigger.removeEventListener('refreshInit', startMeasuring);
      ScrollTrigger.removeEventListener('refresh', endMeasuring);
      trigger.kill();
      root.style.overflowAnchor = pageAnchor;
    },
  };
}
