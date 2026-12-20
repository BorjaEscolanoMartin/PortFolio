// The hero's effects, wired as in lab-efectos' hero-intro demo (demos/hero-intro/main.ts at
// 695825b), without its URL parameters and debug hooks. Hero.jsx loads this module with a
// dynamic import(), so GSAP and OGL travel in their own chunk.
import { blockReveal } from '../effects/block-reveal/block-reveal';
import { codeTrail } from '../effects/code-trail/code-trail';
import { heroIntro } from '../effects/hero-intro/hero-intro';
import { wordRotate } from '../effects/word-rotate/word-rotate';
import { HERO_CODE } from '../data/heroCode';

/**
 * The code trail's thickness (percentage of the figure's width) and its halo's maximum
 * opacity and width (percentages): the lab demo's values (demos/hero-intro/trail.ts),
 * chosen on real screens.
 */
const TRAIL_THICKNESS = 22;
const HALO_OPACITY = 50;
const HALO_WIDTH = 30;

/** The hero's pieces, found by the page; the effects only use what they receive. */
export interface HeroElements {
  hero: HTMLElement;
  glow: HTMLElement;
  name: HTMLElement;
  /** In order: eyebrow, title, animated line, credential, buttons, links. */
  texts: HTMLElement[];
  line: HTMLElement;
  figure: HTMLElement;
}

export interface HeroEffectsOptions {
  /** "Pausar animaciones" at start: the entry shows its final state at once. */
  paused: boolean;
  /** The words the animated line rotates, in the page's language. */
  words: string[];
}

export interface HeroEffects {
  /** Pauses or resumes the entry, the word and the trail; the same state again does nothing. */
  setPaused(paused: boolean): void;
  destroy(): void;
}

export function startHeroEffects(elements: HeroElements, options: HeroEffectsOptions): HeroEffects {
  const { hero, glow, name: nameEl, texts, line, figure } = elements;
  let paused = options.paused;

  // Created and paused: the entry resumes it when its line has faded in.
  const word = wordRotate(line, { words: options.words });
  word.pause();
  const trail = codeTrail(figure, {
    code: HERO_CODE,
    trailThickness: TRAIL_THICKNESS,
    haloOpacityPercent: HALO_OPACITY,
    haloWidthPercent: HALO_WIDTH,
  });
  if (paused) trail.pause();
  // Created in the same task as the entry, so a late entry never paints covers over a name
  // already shown (see lab-efectos NOTES.md).
  const name = blockReveal(nameEl, { trigger: 'manual' });
  // No timing options: hero-intro applies its defaults only to missing keys.
  const entry = heroIntro(hero, { glow, name, figure, texts, wordRotate: word, wordLine: line, immediate: paused });
  const instances = [entry, word, trail];

  return {
    setPaused(next) {
      if (next === paused) return;
      paused = next;
      for (const instance of instances) {
        if (paused) instance.pause();
        else instance.resume();
      }
    },
    destroy() {
      // The entry owns the name and destroys it.
      for (const instance of instances) instance.destroy();
    },
  };
}
