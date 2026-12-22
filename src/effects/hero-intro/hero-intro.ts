import { gsap } from 'gsap';
import type { PausableEffect, PausableEffectInstance } from '../../lib/effect';
import { fontsReady as documentFontsReady } from '../../lib/fonts-ready';
import { prefersReducedMotion as prefersRealReducedMotion } from '../../lib/prefers-reduced-motion';
import { HERO_INTRO_PENDING_ATTR } from './mark';

/** Environment-dependent seams, replaceable in unit tests. */
export interface HeroIntroDeps {
  fontsReady(): Promise<unknown>;
  prefersReducedMotion(): boolean;
}

/**
 * The name, already set up with block-reveal's manual trigger (a `BlockRevealInstance`).
 * The entry owns it.
 */
export interface HeroIntroName {
  play(): void;
  destroy(): void;
  /** True once its reveal has finished. */
  isRevealed(): boolean;
}

/**
 * The pieces arrive ready-made: the entry never looks for elements of its own.
 */
export interface HeroIntroOptions {
  /** The background glow. */
  glow?: HTMLElement;
  /** The name's block-reveal instance (manual trigger). */
  name?: HeroIntroName;
  /** The figure's container. */
  figure?: HTMLElement;
  /** The text elements, in order: eyebrow, title, animated line, credential, buttons, links. */
  texts?: HTMLElement[];
  /** The word rotation instance, already created and paused. */
  wordRotate?: PausableEffectInstance;
  /** The word rotation's own line element, which must be in `texts`. */
  wordLine?: HTMLElement;
  /** When the glow's fade starts, in ms from the sequence start. Default 0. */
  glowStartMs?: number;
  /** Duration of the glow's fade, in ms. Default 600. */
  glowFadeMs?: number;
  /** When the name's `play()` is called, in ms from the sequence start. Default 100. */
  namePlayMs?: number;
  /** When the figure starts, in ms from the sequence start. Default 300. */
  figureStartMs?: number;
  /** How far below its place the figure starts, in px. Default 24. */
  figureOffsetPx?: number;
  /** Duration of the figure's movement, in ms. Default 700. */
  figureDurationMs?: number;
  /** When the first text element starts, in ms from the sequence start. Default 500. */
  textStartMs?: number;
  /** How far below its place each text element starts, in px. Default 12. */
  textOffsetPx?: number;
  /** Duration of each text element's movement, in ms. Default 500. */
  textDurationMs?: number;
  /** Time between the starts of two text elements, in ms. Default 80. */
  textStaggerMs?: number;
  /** Longest wait for the fonts before the sequence starts, in ms. Default 800. */
  fontsTimeoutMs?: number;
  /** Curve of every movement (a GSAP ease). Default `power2.out`. */
  ease?: string;
  /**
   * Shows everything in its final state at once, without animating or waiting for the
   * fonts. The page uses it when "Pausar animaciones" is on. Default `false`.
   */
  immediate?: boolean;
  deps?: Partial<HeroIntroDeps>;
}

const DEFAULTS = {
  glowStartMs: 0,
  glowFadeMs: 600,
  namePlayMs: 100,
  figureStartMs: 300,
  figureOffsetPx: 24,
  figureDurationMs: 700,
  textStartMs: 500,
  textOffsetPx: 12,
  textDurationMs: 500,
  textStaggerMs: 80,
  fontsTimeoutMs: 800,
};

const seconds = (ms: number) => ms / 1000;

export const heroIntro: PausableEffect<HeroIntroOptions> = (root, options = {}) => {
  const fontsReady = options.deps?.fontsReady ?? documentFontsReady;
  const { glow, name, figure, texts, wordRotate, wordLine } = options;

  const inert = { destroy() {}, pause() {}, resume() {} };
  // Without its pieces the entry does nothing (see NOTES.md).
  if (!glow || !name || !figure || !texts || !wordRotate) return inert;

  // The page's head script mark (see NOTES.md): its absence at the start means a late entry.
  const page = root.ownerDocument.documentElement;
  const removeMark = () => {
    if (page.hasAttribute(HERO_INTRO_PENDING_ATTR)) page.removeAttribute(HERO_INTRO_PENDING_ATTR);
  };

  // Immediate final state, or reduced motion (read once, now): the pieces are left as the
  // page's CSS shows them, and the name is shown without animating (its destroy() removes
  // the covers at once).
  const prefersReducedMotion = options.deps?.prefersReducedMotion ?? prefersRealReducedMotion;
  if (options.immediate || prefersReducedMotion()) {
    name.destroy();
    // Everything is in its final state: nothing may stay hidden by the mark.
    removeMark();
    return inert;
  }

  // `??` per value: an explicit `undefined` must not override a default.
  const t = Object.fromEntries(
    Object.entries(DEFAULTS).map(([key, value]) => [key, options[key as keyof typeof DEFAULTS] ?? value]),
  ) as typeof DEFAULTS;
  const ease = options.ease ?? 'power2.out';

  // Each fade is its own tween and each call a delayed call, all started together, so a
  // finished fade leaves nothing behind (see NOTES.md). Kept to finish or cancel them.
  // `lazy: false`: the initial state is written at once, even when the sequence starts
  // during a GSAP tick, so it is already on the pieces when the mark is removed.
  let namePlayed = false;
  const fades: gsap.core.Tween[] = [];
  const calls: gsap.core.Tween[] = [];
  // What the entry writes: GSAP's opacity and transform, plus the individual transform
  // properties it resets. Their inline values from before the sequence, to put back.
  const WRITTEN = ['opacity', 'transform', 'translate', 'rotate', 'scale'];
  const originals = [glow, figure, ...texts].map((el) => ({
    el,
    hadStyle: el.hasAttribute('style'),
    values: WRITTEN.map((prop) => el.style.getPropertyValue(prop)),
  }));
  /** Restores only what the entry wrote, so other code's styles survive (see NOTES.md). */
  const restoreStyles = () => {
    for (const { el, hadStyle, values } of originals) {
      WRITTEN.forEach((prop, i) => {
        if (values[i]) el.style.setProperty(prop, values[i]);
        else el.style.removeProperty(prop);
      });
      if (!hadStyle && el.getAttribute('style') === '') el.removeAttribute('style');
    }
  };

  const startSequence = () => {
    fades.push(
      gsap.fromTo(glow, { opacity: 0 }, { opacity: 1, ease, lazy: false, duration: seconds(t.glowFadeMs), delay: seconds(t.glowStartMs) }),
    );
    calls.push(
      gsap.delayedCall(seconds(t.namePlayMs), () => {
        namePlayed = true;
        name.play();
      }),
    );
    fades.push(gsap.fromTo(
      figure,
      { opacity: 0, y: t.figureOffsetPx },
      { opacity: 1, y: 0, ease, lazy: false, duration: seconds(t.figureDurationMs), delay: seconds(t.figureStartMs) },
    ));
    texts.forEach((text, i) => {
      fades.push(gsap.fromTo(
        text,
        { opacity: 0, y: t.textOffsetPx },
        { opacity: 1, y: 0, ease, lazy: false, duration: seconds(t.textDurationMs), delay: seconds(t.textStartMs + i * t.textStaggerMs) },
      ));
    });
    // The word starts rotating once its line has faded in; if the line is not among the
    // text elements, once the whole sequence has ended.
    const textEndMs = (i: number) => t.textStartMs + i * t.textStaggerMs + t.textDurationMs;
    const sequenceEndMs = Math.max(
      t.glowStartMs + t.glowFadeMs,
      t.namePlayMs,
      t.figureStartMs + t.figureDurationMs,
      texts.length > 0 ? textEndMs(texts.length - 1) : 0,
    );
    const lineIndex = wordLine ? texts.indexOf(wordLine) : -1;
    const resumeMs = lineIndex >= 0 ? textEndMs(lineIndex) : sequenceEndMs;
    calls.push(gsap.delayedCall(seconds(resumeMs), () => wordRotate.resume()));
    // Every piece is in its initial state now (fromTo renders it at once), and the page made
    // the name's covers before the entry: removing the mark is the signal that it started.
    removeMark();
  };

  // The sequence starts when the fonts load, or at the limit, whichever comes first.
  let started = false;
  // Set by pause() or destroy(): the entry is over, and never touches the word again.
  let stopped = false;
  const start = () => {
    // Stopped while waiting for the fonts: the sequence never starts.
    if (started || stopped) return;
    started = true;
    clearTimeout(fontsTimer);
    // Late entry: the safety net already showed everything. Nothing is hidden again, the
    // name is shown without animating and the word starts rotating.
    if (!page.hasAttribute(HERO_INTRO_PENDING_ATTR)) {
      name.destroy();
      wordRotate.resume();
      return;
    }
    startSequence();
  };
  const fontsTimer = setTimeout(start, t.fontsTimeoutMs);
  // Fonts that fail to load start the sequence at once (see NOTES.md).
  void fontsReady().then(start, start);

  // The entry owns the name: it destroys it once, at the latest in its own destroy().
  let nameDestroyed = false;
  const destroyName = () => {
    if (nameDestroyed) return;
    nameDestroyed = true;
    name.destroy();
  };

  /** Jumps to the final state and cancels everything pending. Only the first call acts. */
  const stop = () => {
    if (stopped) return;
    stopped = true;
    clearTimeout(fontsTimer);
    // Every fade jumps to its end (without callbacks), which also takes it off GSAP's
    // root; the pending calls are cancelled.
    for (const fade of fades) fade.progress(1, true);
    for (const call of calls) call.kill();
    // A name whose reveal has not started, or is running, is shown without animating.
    if (!namePlayed || !name.isRevealed()) destroyName();
    // Stopped before the sequence started: nothing may stay hidden by the mark.
    removeMark();
  };

  return {
    destroy() {
      stop();
      // Even a name whose reveal has finished: then nothing visible changes.
      destroyName();
      restoreStyles();
    },
    pause: stop,
    resume() {},
  };
};
