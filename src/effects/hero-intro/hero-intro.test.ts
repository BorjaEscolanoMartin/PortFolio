import { gsap } from 'gsap';
import { afterEach, beforeEach, describe, expect, expectTypeOf, it, vi } from 'vitest';
import type { Effect, PausableEffect } from '../../lib/effect';
import { heroIntro, type HeroIntroOptions } from './hero-intro';
import { HERO_INTRO_PENDING_ATTR } from './mark';

const hasMark = () => document.documentElement.hasAttribute(HERO_INTRO_PENDING_ATTR);
const setMark = () => document.documentElement.setAttribute(HERO_INTRO_PENDING_ATTR, '');

/**
 * A hero like the demo's, with stand-ins for the name and the word rotation instances, and
 * the document marked as the page's head script does.
 */
function createHero() {
  setMark();
  const header = document.createElement('header');
  header.innerHTML = '<a href="#">BEM_DEV</a><button type="button">Pausar animaciones</button>';
  const root = document.createElement('section');
  const glow = document.createElement('div');
  const texts = ['p', 'h1', 'p', 'p', 'div', 'ul'].map((tag) => document.createElement(tag));
  const nameEl = document.createElement('p');
  nameEl.textContent = 'BEM_DEV';
  const figure = document.createElement('div');
  root.append(glow, ...texts, nameEl, figure);
  document.body.append(header, root);
  const name = { play: vi.fn(), destroy: vi.fn(), isRevealed: vi.fn(() => false) };
  const word = { pause: vi.fn(), resume: vi.fn(), destroy: vi.fn() };
  return { header, root, glow, texts, line: texts[2], nameEl, figure, name, word };
}

type Hero = ReturnType<typeof createHero>;

/** Every piece of `hero`, fonts already loaded and no reduced motion, plus `extra`. */
function heroOptions(hero: Hero, extra: HeroIntroOptions = {}): HeroIntroOptions {
  return {
    glow: hero.glow,
    name: hero.name,
    figure: hero.figure,
    texts: hero.texts,
    wordRotate: hero.word,
    wordLine: hero.line,
    ...extra,
    // Merged, so a test that replaces one dependency keeps the others.
    deps: { fontsReady: () => Promise.resolve(), prefersReducedMotion: () => false, ...extra.deps },
  };
}

/**
 * Simulated clock: GSAP's root timeline and the timers advance together, 1 ms at a time,
 * the root first so a timer that starts the sequence sees the time it fires at. The root
 * counts in the ticker's time base, which keeps running in real time, so each test starts
 * from the ticker's current time and the root never goes back.
 */
let rootMs = 0;
async function advance(ms: number) {
  for (let i = 0; i < ms; i++) {
    rootMs += 1;
    gsap.updateRoot(rootMs / 1000);
    await vi.advanceTimersByTimeAsync(1);
  }
}

/** Minimal typing for Node's `process` events (Vitest runs in Node; @types/node is not installed). */
const nodeProcess = (
  globalThis as unknown as {
    process: {
      on(event: 'unhandledRejection', listener: (reason: unknown) => void): void;
      off(event: 'unhandledRejection', listener: (reason: unknown) => void): void;
    };
  }
).process;

/** A promise the test resolves by hand, to control when fonts are ready. */
function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>((r) => {
    resolve = r;
  });
  return { promise, resolve };
}

/** Lets resolved promises (fonts) run without moving the clock. */
const flush = () => vi.advanceTimersByTimeAsync(0);

const opacity = (el: Element) => Number(gsap.getProperty(el, 'opacity'));

/** Nothing left to run: no tween or delayed call in GSAP's root, and no timer. */
function expectNothingPending() {
  expect(gsap.globalTimeline.getChildren(true, true, true), 'tweens and delayed calls').toHaveLength(0);
  expect(vi.getTimerCount(), 'timers').toBe(0);
}

/**
 * Progress (0 to 1) of the only running animation of `el`. Read instead of the value near
 * the end: with an ease-out the last milliseconds change it by less than the property's
 * precision. A finished animation is removed from the root, so it is not found any more.
 */
function progressOf(el: Element): number {
  const tweens = gsap.getTweensOf(el);
  expect(tweens, 'animations of the element').toHaveLength(1);
  return tweens[0].progress();
}

const offsetY = (el: Element) => Number(gsap.getProperty(el, 'y'));

interface Fade {
  /** Last millisecond before the element starts to change (its fade's start). */
  startMs: number;
  /** First millisecond with its animation finished. */
  endMs: number;
  /** Opacity and vertical offset in px before the fade starts. */
  initial: { opacity: number; y: number };
  /** Opacity and vertical offset in px once finished. */
  final: { opacity: number; y: number };
}

/**
 * Advances the clock 1 ms at a time for `ms` and reads, for each element, when its fade
 * starts (the millisecond before its opacity first rises) and ends (no animation left).
 * Times count from the moment the call starts.
 */
async function sampleFades(elements: Element[], ms: number): Promise<Fade[]> {
  const fades = elements.map((el) => ({
    startMs: NaN,
    endMs: NaN,
    initial: { opacity: opacity(el), y: offsetY(el) },
    final: { opacity: NaN, y: NaN },
  }));
  for (let t = 1; t <= ms; t++) {
    await advance(1);
    elements.forEach((el, i) => {
      const fade = fades[i];
      if (Number.isNaN(fade.startMs) && opacity(el) > fade.initial.opacity) fade.startMs = t - 1;
      if (!Number.isNaN(fade.startMs) && Number.isNaN(fade.endMs) && gsap.getTweensOf(el).length === 0) {
        fade.endMs = t;
        fade.final = { opacity: opacity(el), y: offsetY(el) };
      }
    });
  }
  return fades;
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  gsap.ticker.remove(gsap.updateRoot);
  rootMs = Math.max(rootMs, Math.ceil(gsap.ticker.time * 1000)) + 1;
  gsap.updateRoot(rootMs / 1000);
});

afterEach(() => {
  gsap.globalTimeline.clear();
  gsap.ticker.add(gsap.updateRoot);
  vi.useRealTimers();
  document.body.innerHTML = '';
  document.documentElement.removeAttribute(HERO_INTRO_PENDING_ATTR);
});

describe('heroIntro', () => {
  it('S-hero-intro: the module meets the PausableEffect contract: destroy(), pause() and resume()', () => {
    expectTypeOf(heroIntro).toMatchTypeOf<PausableEffect<HeroIntroOptions>>();
    expectTypeOf(heroIntro).toMatchTypeOf<Effect<HeroIntroOptions>>();

    const root = document.createElement('section');
    const instance = heroIntro(root, {});

    expect(instance).toEqual({
      destroy: expect.any(Function),
      pause: expect.any(Function),
      resume: expect.any(Function),
    });
  });

  describe('sequence', () => {
    it('S-hero-intro: when the sequence starts, the glow starts a 600 ms opacity fade at 0 ms', async () => {
      const hero = createHero();
      heroIntro(hero.root, heroOptions(hero));
      await flush();

      expect(opacity(hero.glow)).toBe(0);
      expect(progressOf(hero.glow)).toBe(0);
      await advance(1);
      expect(opacity(hero.glow)).toBeGreaterThan(0);
      await advance(298);
      expect(opacity(hero.glow)).toBeGreaterThan(0);
      expect(opacity(hero.glow)).toBeLessThan(1);
      await advance(300);
      expect(progressOf(hero.glow)).toBeLessThan(1);
      await advance(1);
      // Finished at 600 ms: no animation left, fully opaque.
      expect(gsap.getTweensOf(hero.glow)).toHaveLength(0);
      expect(opacity(hero.glow)).toBe(1);
    });

    it("S-hero-intro: the name's play() is called once, at 100 ms, and not before", async () => {
      const hero = createHero();
      heroIntro(hero.root, heroOptions(hero));
      await flush();

      await advance(99);
      expect(hero.name.play).not.toHaveBeenCalled();
      await advance(1);
      expect(hero.name.play).toHaveBeenCalledTimes(1);
      await advance(3000);
      expect(hero.name.play).toHaveBeenCalledTimes(1);
      expect(hero.name.destroy).not.toHaveBeenCalled();
    });

    it('S-hero-intro: at 300 ms the figure starts a fade with a 24 px rise that lasts 700 ms', async () => {
      const hero = createHero();
      heroIntro(hero.root, heroOptions(hero));
      await flush();

      const [figure] = await sampleFades([hero.figure], 1500);
      expect(figure).toEqual({
        startMs: 300,
        endMs: 1000,
        initial: { opacity: 0, y: 24 },
        final: { opacity: 1, y: 0 },
      });
    });

    it('S-hero-intro: each text element starts a 500 ms fade with a 12 px rise; with six elements they start at 500, 580, 660, 740, 820 and 900 ms, in the order of the list', async () => {
      const hero = createHero();
      heroIntro(hero.root, heroOptions(hero));
      await flush();

      const fades = await sampleFades(hero.texts, 1600);
      expect(fades.map((f) => f.startMs)).toEqual([500, 580, 660, 740, 820, 900]);
      expect(fades.map((f) => f.endMs)).toEqual([1000, 1080, 1160, 1240, 1320, 1400]);
      fades.forEach((fade) => {
        expect(fade.initial).toEqual({ opacity: 0, y: 12 });
        expect(fade.final).toEqual({ opacity: 1, y: 0 });
      });
    });

    it("S-hero-intro: the word rotation's resume() is called once, when the animated line's fade ends (1160 ms by default), and not before", async () => {
      const hero = createHero();
      heroIntro(hero.root, heroOptions(hero));
      await flush();

      await advance(1159);
      expect(hero.word.resume).not.toHaveBeenCalled();
      await advance(1);
      expect(hero.word.resume).toHaveBeenCalledTimes(1);
      await advance(3000);
      expect(hero.word.resume).toHaveBeenCalledTimes(1);
      expect(hero.word.pause).not.toHaveBeenCalled();
    });

    it("S-hero-intro: if the animated line is not in the text list, the word rotation's resume() is called once, when the sequence ends (1400 ms by default)", async () => {
      const hero = createHero();
      const otherLine = document.createElement('p');
      hero.root.append(otherLine);
      heroIntro(hero.root, heroOptions(hero, { wordLine: otherLine }));
      await flush();

      await advance(1399);
      expect(hero.word.resume).not.toHaveBeenCalled();
      await advance(1);
      expect(hero.word.resume).toHaveBeenCalledTimes(1);
      await advance(3000);
      expect(hero.word.resume).toHaveBeenCalledTimes(1);
    });

    it('S-hero-intro: every movement uses the power2.out curve by default; with another curve in the options, every movement uses the new one', async () => {
      // Each element read halfway through its fade: [element's hero key, half point in ms, offset in px].
      const halfways: [(hero: Hero) => HTMLElement, number, number][] = [
        [(hero) => hero.glow, 300, 0],
        [(hero) => hero.figure, 650, 24],
        ...[0, 1, 2, 3, 4, 5].map((i): [(hero: Hero) => HTMLElement, number, number] => [
          (hero) => hero.texts[i],
          750 + i * 80,
          12,
        ]),
      ];
      const expected = (curve: string, offset: number) => {
        const eased = gsap.parseEase(curve)(0.5);
        return { opacity: eased, y: offset * (1 - eased) };
      };
      // One hero after the other: two entries on one page would share the document's mark.
      for (const [options, curve] of [[{}, 'power2.out'], [{ ease: 'power4.in' }, 'power4.in']] as const) {
        document.body.innerHTML = '';
        const hero = createHero();
        heroIntro(hero.root, heroOptions(hero, options));
        await flush();

        let elapsed = 0;
        for (const [piece, half, offset] of [...halfways].sort((a, b) => a[1] - b[1])) {
          await advance(half - elapsed);
          elapsed = half;
          const el = piece(hero);
          const { opacity: o, y } = expected(curve, offset);
          expect(opacity(el), `${curve} opacity at ${half} ms`).toBeCloseTo(o, 3);
          expect(offsetY(el), `${curve} offset at ${half} ms`).toBeCloseTo(y, 2);
        }
        await advance(2000);
      }
    });

    it('S-hero-intro: every time, duration and offset of the options table can be changed; with different values the sequence uses the new ones', async () => {
      const hero = createHero();
      const calls: Record<'play' | 'resume', number[]> = { play: [], resume: [] };
      hero.name.play.mockImplementation(() => calls.play.push(rootMs));
      hero.word.resume.mockImplementation(() => calls.resume.push(rootMs));
      heroIntro(
        hero.root,
        heroOptions(hero, {
          glowStartMs: 50,
          glowFadeMs: 400,
          namePlayMs: 250,
          figureStartMs: 120,
          figureOffsetPx: 40,
          figureDurationMs: 300,
          textStartMs: 200,
          textOffsetPx: 8,
          textDurationMs: 250,
          textStaggerMs: 30,
          fontsTimeoutMs: 300,
          deps: { fontsReady: () => new Promise(() => {}) },
        }),
      );
      await flush();

      // The fonts never load: the sequence starts at the new limit.
      await advance(299);
      expect(gsap.getTweensOf(hero.glow)).toHaveLength(0);
      await advance(1);
      const startMs = rootMs;

      const [glow, figure, ...texts] = await sampleFades([hero.glow, hero.figure, ...hero.texts], 800);
      expect(glow).toMatchObject({ startMs: 50, endMs: 450 });
      expect(figure).toEqual({ startMs: 120, endMs: 420, initial: { opacity: 0, y: 40 }, final: { opacity: 1, y: 0 } });
      expect(texts.map((t) => t.startMs)).toEqual([200, 230, 260, 290, 320, 350]);
      expect(texts.map((t) => t.endMs)).toEqual([450, 480, 510, 540, 570, 600]);
      texts.forEach((text) => expect(text.initial).toEqual({ opacity: 0, y: 8 }));
      expect(calls.play.map((ms) => ms - startMs)).toEqual([250]);
      // The animated line is the third text element: its fade ends at 200 + 2 × 30 + 250 ms.
      expect(calls.resume.map((ms) => ms - startMs)).toEqual([510]);
    });

    it('S-hero-intro: the entry acts only on the elements and instances it receives in the options: it does not look for elements inside the hero root', async () => {
      const hero = createHero();
      // Lookalikes the entry was not given, with the demo's markers.
      const extras = ['data-hero-glow', 'data-hero-name', 'data-hero-figure', 'data-hero-text'].map((marker) => {
        const el = document.createElement('div');
        el.setAttribute(marker, '');
        el.className = 'hero__glow hero__figure';
        hero.root.append(el);
        return el;
      });
      const lookups = (['querySelector', 'querySelectorAll', 'getElementsByClassName', 'getElementsByTagName'] as const).map(
        (method) => vi.spyOn(hero.root, method),
      );
      const documentLookups = (['querySelector', 'querySelectorAll', 'getElementById'] as const).map((method) =>
        vi.spyOn(document, method),
      );

      heroIntro(hero.root, heroOptions(hero));
      await flush();
      await advance(2000);

      for (const spy of [...lookups, ...documentLookups]) expect(spy).not.toHaveBeenCalled();
      for (const el of extras) {
        expect(el.getAttribute('style')).toBeNull();
        expect(gsap.getTweensOf(el)).toHaveLength(0);
      }
    });

    it('S-hero-intro: the entry runs once: once the sequence has ended, it does not start again', async () => {
      const hero = createHero();
      const fonts = deferred();
      heroIntro(hero.root, heroOptions(hero, { deps: { fontsReady: () => fonts.promise } }));
      await flush();

      // Started by the 800 ms limit and ended.
      await advance(800 + 1400);
      const pieces = [hero.glow, hero.figure, ...hero.texts];
      for (const el of pieces) expect(opacity(el)).toBe(1);

      // The fonts arriving late, and time going on, start nothing again.
      fonts.resolve();
      await flush();
      await advance(2000);
      for (const el of pieces) {
        expect(gsap.getTweensOf(el)).toHaveLength(0);
        expect(opacity(el)).toBe(1);
      }
      expect(hero.name.play).toHaveBeenCalledTimes(1);
      expect(hero.word.resume).toHaveBeenCalledTimes(1);
    });

    it('S-hero-intro: the entry does not touch the header', async () => {
      const hero = createHero();
      const before = hero.header.outerHTML;

      heroIntro(hero.root, heroOptions(hero));
      await flush();
      await advance(700);
      expect(hero.header.outerHTML).toBe(before);
      await advance(1300);

      expect(hero.header.outerHTML).toBe(before);
      for (const el of [hero.header, ...hero.header.querySelectorAll('*')]) {
        expect(gsap.getTweensOf(el)).toHaveLength(0);
      }
    });

    it('S-hero-intro: when the mark is removed, each element is already in its initial state (the unit part of the e2e criterion: the entry removes the mark once it has started)', async () => {
      const hero = createHero();
      setMark();
      const fonts = deferred();
      const statesWhenRemoved: { opacity: number; y: number }[][] = [];
      const removeAttribute = document.documentElement.removeAttribute.bind(document.documentElement);
      vi.spyOn(document.documentElement, 'removeAttribute').mockImplementation((attr) => {
        if (attr === HERO_INTRO_PENDING_ATTR) {
          statesWhenRemoved.push([hero.glow, hero.figure, ...hero.texts].map((el) => ({ opacity: opacity(el), y: offsetY(el) })));
        }
        removeAttribute(attr);
      });
      heroIntro(hero.root, heroOptions(hero, { deps: { fontsReady: () => fonts.promise } }));

      // Waiting for the fonts: the mark stays.
      await advance(300);
      expect(hasMark()).toBe(true);

      fonts.resolve();
      await flush();
      expect(hasMark()).toBe(false);
      expect(statesWhenRemoved).toEqual([
        [
          { opacity: 0, y: 0 },
          { opacity: 0, y: 24 },
          ...hero.texts.map(() => ({ opacity: 0, y: 12 })),
        ],
      ]);
    });
  });

  describe('fonts', () => {
    it('S-hero-intro: if the fonts load before 800 ms, the sequence starts when they load', async () => {
      const hero = createHero();
      const fonts = deferred();
      heroIntro(hero.root, heroOptions(hero, { deps: { fontsReady: () => fonts.promise } }));

      await advance(300);
      expect(gsap.getTweensOf(hero.glow)).toHaveLength(0);
      expect(hero.name.play).not.toHaveBeenCalled();

      fonts.resolve();
      await flush();
      // From here the sequence counts its times: the glow starts now, the name 100 ms later.
      const [glow] = await sampleFades([hero.glow], 99);
      expect(glow.startMs).toBe(0);
      expect(hero.name.play).not.toHaveBeenCalled();
      await advance(1);
      expect(hero.name.play).toHaveBeenCalledTimes(1);
    });

    it('S-hero-intro: if the fonts have not loaded at 800 ms, the sequence starts at 800 ms anyway', async () => {
      const hero = createHero();
      heroIntro(hero.root, heroOptions(hero, { deps: { fontsReady: () => new Promise(() => {}) } }));
      await flush();

      await advance(799);
      expect(gsap.getTweensOf(hero.glow)).toHaveLength(0);
      await advance(1);
      // Started now: the glow in its initial state, at the very start of its fade.
      expect(progressOf(hero.glow)).toBe(0);
      expect(opacity(hero.glow)).toBe(0);
      await advance(99);
      expect(hero.name.play).not.toHaveBeenCalled();
      await advance(1);
      expect(hero.name.play).toHaveBeenCalledTimes(1);
    });

    it('NOTES: if waiting for the fonts fails, the sequence starts at once, and the error is not left unhandled', async () => {
      const unhandled = vi.fn();
      nodeProcess.on('unhandledRejection', unhandled);
      try {
        const hero = createHero();
        heroIntro(hero.root, heroOptions(hero, { deps: { fontsReady: () => Promise.reject(new Error('fonts failed')) } }));
        await flush();

        expect(progressOf(hero.glow)).toBe(0);
        await advance(100);
        expect(hero.name.play).toHaveBeenCalledTimes(1);
        // Give Node a macrotask to report the rejection if it was left unhandled.
        vi.useRealTimers();
        await new Promise((resolve) => setTimeout(resolve, 0));
        expect(unhandled).not.toHaveBeenCalled();
      } finally {
        nodeProcess.off('unhandledRejection', unhandled);
      }
    });
  });

  describe('immediate final state and reduced motion', () => {
    const pieces = (hero: Hero) => [hero.glow, hero.figure, ...hero.texts];

    it('S-hero-intro: with the immediate final state, everything is opaque and in place at init, with no animations and without waiting for the fonts', async () => {
      const hero = createHero();
      const fontsReady = vi.fn(() => new Promise(() => {}));
      heroIntro(hero.root, heroOptions(hero, { immediate: true, deps: { fontsReady } }));

      const expectFinal = () => {
        for (const el of pieces(hero)) {
          expect(opacity(el)).toBe(1);
          expect(offsetY(el)).toBe(0);
          expect(gsap.getTweensOf(el)).toHaveLength(0);
        }
      };
      expectFinal();
      await flush();
      await advance(2000);
      expectFinal();
      expect(fontsReady).not.toHaveBeenCalled();
    });

    it("S-hero-intro: with the immediate final state, the name's destroy() is called, not play(), and neither resume() nor pause() of the word rotation is called", async () => {
      const hero = createHero();
      heroIntro(hero.root, heroOptions(hero, { immediate: true }));
      expect(hero.name.destroy).toHaveBeenCalledTimes(1);

      await flush();
      await advance(2000);
      expect(hero.name.destroy).toHaveBeenCalledTimes(1);
      expect(hero.name.play).not.toHaveBeenCalled();
      expect(hero.word.resume).not.toHaveBeenCalled();
      expect(hero.word.pause).not.toHaveBeenCalled();
    });

    it('S-hero-intro: with reduced motion (read at init), the result is the same as with the immediate final state', async () => {
      const hero = createHero();
      const fontsReady = vi.fn(() => new Promise(() => {}));
      // Reduced motion at init; a later change must not matter.
      let reduced = true;
      const prefersReducedMotion = vi.fn(() => reduced);
      heroIntro(hero.root, heroOptions(hero, { deps: { fontsReady, prefersReducedMotion } }));
      reduced = false;

      await flush();
      await advance(2000);
      for (const el of pieces(hero)) {
        // Read first: reading the offset through GSAP writes its own transform defaults.
        expect(el.getAttribute('style')).toBeNull();
        expect(opacity(el)).toBe(1);
        expect(offsetY(el)).toBe(0);
        expect(gsap.getTweensOf(el)).toHaveLength(0);
      }
      expect(fontsReady).not.toHaveBeenCalled();
      expect(hero.name.destroy).toHaveBeenCalledTimes(1);
      expect(hero.name.play).not.toHaveBeenCalled();
      expect(hero.word.resume).not.toHaveBeenCalled();
      expect(hero.word.pause).not.toHaveBeenCalled();
      expect(prefersReducedMotion).toHaveBeenCalledTimes(1);
    });

    it('S-hero-intro: with the immediate final state and the mark on, the entry leaves everything in its final state and then removes the mark', () => {
      const hero = createHero();
      setMark();
      const finalWhenRemoved: boolean[] = [];
      const removeAttribute = document.documentElement.removeAttribute.bind(document.documentElement);
      vi.spyOn(document.documentElement, 'removeAttribute').mockImplementation((attr) => {
        if (attr === HERO_INTRO_PENDING_ATTR) finalWhenRemoved.push(hero.name.destroy.mock.calls.length === 1);
        removeAttribute(attr);
      });

      heroIntro(hero.root, heroOptions(hero, { immediate: true }));

      expect(hasMark()).toBe(false);
      // Removed once, with the name already shown.
      expect(finalWhenRemoved).toEqual([true]);
      for (const el of pieces(hero)) expect(el.getAttribute('style')).toBeNull();
    });
  });

  describe('late entry', () => {
    it("S-hero-intro: if the document's mark is gone when the sequence starts, everything stays in its final state without animating, without hiding anything again, and the name's destroy() is called, not play()", async () => {
      const hero = createHero();
      const fonts = deferred();
      heroIntro(hero.root, heroOptions(hero, { deps: { fontsReady: () => fonts.promise } }));

      // The safety net acted while the entry waited for the fonts.
      await advance(300);
      document.documentElement.removeAttribute(HERO_INTRO_PENDING_ATTR);
      fonts.resolve();
      await flush();
      await advance(2000);

      for (const el of [hero.glow, hero.figure, ...hero.texts]) {
        // Never hidden again: the entry wrote nothing on the pieces.
        expect(el.getAttribute('style')).toBeNull();
        expect(gsap.getTweensOf(el)).toHaveLength(0);
      }
      expect(hero.name.destroy).toHaveBeenCalledTimes(1);
      expect(hero.name.play).not.toHaveBeenCalled();
      expect(hasMark()).toBe(false);
    });

    it("S-hero-intro: in a late entry without pause(), the word rotation's resume() is called once; if pause() was called before, it is not", async () => {
      for (const pausedBefore of [false, true]) {
        document.body.innerHTML = '';
        const hero = createHero();
        const fonts = deferred();
        const instance = heroIntro(hero.root, heroOptions(hero, { deps: { fontsReady: () => fonts.promise } }));

        await advance(300);
        if (pausedBefore) instance.pause();
        document.documentElement.removeAttribute(HERO_INTRO_PENDING_ATTR);
        fonts.resolve();
        await flush();
        await advance(2000);

        expect(hero.word.resume, `paused before: ${pausedBefore}`).toHaveBeenCalledTimes(pausedBefore ? 0 : 1);
      }
    });

    it("S-hero-intro: with the immediate final state and no mark on the document, the entry does not act as a late entry: it does not call the word rotation's resume()", async () => {
      const hero = createHero();
      document.documentElement.removeAttribute(HERO_INTRO_PENDING_ATTR);
      heroIntro(hero.root, heroOptions(hero, { immediate: true }));
      await flush();
      await advance(2000);

      expect(hero.word.resume).not.toHaveBeenCalled();
    });

    it("S-hero-intro: with reduced motion and no mark on the document, the entry does not act as a late entry: it does not call the word rotation's resume()", async () => {
      const hero = createHero();
      // With reduced motion the head script does not mark the document.
      document.documentElement.removeAttribute(HERO_INTRO_PENDING_ATTR);
      heroIntro(hero.root, heroOptions(hero, { deps: { prefersReducedMotion: () => true } }));
      await flush();
      await advance(2000);

      expect(hero.word.resume).not.toHaveBeenCalled();
    });
  });

  describe('pause()', () => {
    const pieces = (hero: Hero) => [hero.glow, hero.figure, ...hero.texts];
    const expectFinal = (hero: Hero) => {
      for (const el of pieces(hero)) {
        expect(opacity(el)).toBe(1);
        expect(offsetY(el)).toBe(0);
      }
    };

    it("S-hero-intro: pause() during the sequence leaves everything in its final state at once and cancels what is pending: afterwards neither the name's play() nor the word rotation's resume() is called", async () => {
      // Before the name's play() (50 ms) and before the word's resume() (400 ms).
      for (const pauseAtMs of [50, 400]) {
        document.body.innerHTML = '';
        const hero = createHero();
        const instance = heroIntro(hero.root, heroOptions(hero));
        await flush();
        await advance(pauseAtMs);
        const playsBefore = hero.name.play.mock.calls.length;

        instance.pause();
        expectFinal(hero);
        expectNothingPending();

        await advance(3000);
        expect(hero.name.play, `paused at ${pauseAtMs} ms`).toHaveBeenCalledTimes(playsBefore);
        expect(hero.word.resume, `paused at ${pauseAtMs} ms`).not.toHaveBeenCalled();
        expectFinal(hero);
      }
    });

    it("S-hero-intro: pause() before 100 ms calls the name's destroy()", async () => {
      const hero = createHero();
      const instance = heroIntro(hero.root, heroOptions(hero));
      await flush();
      await advance(50);

      instance.pause();
      expect(hero.name.destroy).toHaveBeenCalledTimes(1);
      expectNothingPending();
      await advance(3000);
      expect(hero.name.destroy).toHaveBeenCalledTimes(1);
      expect(hero.name.play).not.toHaveBeenCalled();
    });

    it("S-hero-intro: pause() with the name's reveal in progress calls the name's destroy()", async () => {
      const hero = createHero();
      const instance = heroIntro(hero.root, heroOptions(hero));
      await flush();
      await advance(400);
      expect(hero.name.play).toHaveBeenCalledTimes(1);
      hero.name.isRevealed.mockReturnValue(false);

      instance.pause();
      expect(hero.name.destroy).toHaveBeenCalledTimes(1);
      expectNothingPending();
    });

    it("S-hero-intro: pause() with the name's reveal already finished does not call the name's destroy()", async () => {
      const hero = createHero();
      const instance = heroIntro(hero.root, heroOptions(hero));
      await flush();
      await advance(1300);
      hero.name.isRevealed.mockReturnValue(true);

      instance.pause();
      expect(hero.name.destroy).not.toHaveBeenCalled();
      expectNothingPending();
      await advance(3000);
      expect(hero.name.destroy).not.toHaveBeenCalled();
    });

    it('S-hero-intro: after pause(), the entry does not touch the word rotation again', async () => {
      // Paused while waiting for the fonts, during the sequence, and before a late entry.
      for (const when of ['waiting for the fonts', 'during the sequence', 'before a late entry'] as const) {
        document.body.innerHTML = '';
        const hero = createHero();
        const fonts = deferred();
        const instance = heroIntro(hero.root, heroOptions(hero, { deps: { fontsReady: () => fonts.promise } }));
        await advance(200);
        if (when === 'during the sequence') {
          fonts.resolve();
          await flush();
          await advance(400);
        }
        instance.pause();
        expectNothingPending();
        if (when === 'before a late entry') document.documentElement.removeAttribute(HERO_INTRO_PENDING_ATTR);
        fonts.resolve();
        await flush();
        await advance(3000);

        expect(hero.word.resume, when).not.toHaveBeenCalled();
        expect(hero.word.pause, when).not.toHaveBeenCalled();
        expect(hero.word.destroy, when).not.toHaveBeenCalled();
      }
    });

    it('S-hero-intro: resume() does nothing, before, during or after the sequence and after pause()', async () => {
      /** Everything resume() could change, read at once. */
      const snapshot = (hero: Hero) => ({
        children: gsap.globalTimeline.getChildren(true, true, true).map((c) => [c.startTime(), c.progress()]),
        timers: vi.getTimerCount(),
        pieces: pieces(hero).map((el) => [opacity(el), offsetY(el)]),
        name: [hero.name.play.mock.calls.length, hero.name.destroy.mock.calls.length],
        word: [hero.word.resume.mock.calls.length, hero.word.pause.mock.calls.length],
        mark: hasMark(),
      });
      for (const when of ['before', 'during', 'after', 'after pause()'] as const) {
        document.body.innerHTML = '';
        const hero = createHero();
        const fonts = deferred();
        const instance = heroIntro(hero.root, heroOptions(hero, { deps: { fontsReady: () => fonts.promise } }));
        await advance(200);
        if (when !== 'before') {
          fonts.resolve();
          await flush();
          await advance(when === 'during' ? 400 : 2000);
        }
        if (when === 'after pause()') instance.pause();

        const before = snapshot(hero);
        instance.resume();
        expect(snapshot(hero), when).toEqual(before);
      }
    });

    it('S-hero-intro: pause() and resume() called several times in a row have no extra effects', async () => {
      // Before the name's play() and with its reveal running.
      for (const pauseAtMs of [50, 400]) {
        document.body.innerHTML = '';
        const hero = createHero();
        const instance = heroIntro(hero.root, heroOptions(hero));
        await flush();
        await advance(pauseAtMs);
        const removeMark = vi.spyOn(document.documentElement, 'removeAttribute');

        instance.pause();
        instance.pause();
        instance.resume();
        instance.resume();
        instance.pause();
        expectNothingPending();
        await advance(3000);

        expect(hero.name.destroy, `at ${pauseAtMs} ms`).toHaveBeenCalledTimes(1);
        expect(hero.word.resume, `at ${pauseAtMs} ms`).not.toHaveBeenCalled();
        expect(hero.word.pause, `at ${pauseAtMs} ms`).not.toHaveBeenCalled();
        expect(removeMark, `at ${pauseAtMs} ms`).not.toHaveBeenCalled();
        expectFinal(hero);
        removeMark.mockRestore();
      }
    });
  });

  describe('destroy()', () => {
    const pieces = (hero: Hero) => [hero.glow, hero.figure, ...hero.texts];

    it('S-hero-intro: destroy() during the sequence, or while waiting for the fonts, jumps to the final state and stops animations and timers', async () => {
      for (const when of ['waiting for the fonts', 'during the sequence'] as const) {
        document.body.innerHTML = '';
        const hero = createHero();
        const fonts = deferred();
        const instance = heroIntro(hero.root, heroOptions(hero, { deps: { fontsReady: () => fonts.promise } }));
        await advance(200);
        if (when === 'during the sequence') {
          fonts.resolve();
          await flush();
          await advance(400);
        }
        const plays = hero.name.play.mock.calls.length;

        instance.destroy();
        for (const el of pieces(hero)) {
          expect(opacity(el), when).toBe(1);
          expect(offsetY(el), when).toBe(0);
        }
        expectNothingPending();

        fonts.resolve();
        await flush();
        await advance(3000);
        expectNothingPending();
        expect(hero.name.play, when).toHaveBeenCalledTimes(plays);
        expect(hero.word.resume, when).not.toHaveBeenCalled();
      }
    });

    it('S-hero-intro: pause() or destroy() while waiting for the fonts, with the mark on, leave everything in its final state and remove the mark', async () => {
      for (const method of ['pause', 'destroy'] as const) {
        document.body.innerHTML = '';
        const hero = createHero();
        const instance = heroIntro(hero.root, heroOptions(hero, { deps: { fontsReady: () => new Promise(() => {}) } }));
        await advance(200);
        expect(hasMark()).toBe(true);

        instance[method]();
        expect(hasMark(), method).toBe(false);
        for (const el of pieces(hero)) {
          // Read first: reading the offset through GSAP writes its own transform defaults.
          expect(el.getAttribute('style'), method).toBeNull();
          expect(opacity(el), method).toBe(1);
          expect(offsetY(el), method).toBe(0);
        }
        expect(hero.name.destroy, method).toHaveBeenCalledTimes(1);
        expectNothingPending();
      }
    });

    it("S-hero-intro: destroy() always calls the name's destroy(): before 100 ms, with its reveal in progress and with the sequence already over", async () => {
      const cases = [
        { when: 'before 100 ms', atMs: 50, revealed: false },
        { when: 'reveal in progress', atMs: 400, revealed: false },
        { when: 'sequence over', atMs: 2000, revealed: true },
        { when: 'sequence over, after pause()', atMs: 2000, revealed: true, pausedFirst: true },
      ];
      for (const { when, atMs, revealed, pausedFirst } of cases) {
        document.body.innerHTML = '';
        const hero = createHero();
        hero.name.isRevealed.mockReturnValue(revealed);
        const instance = heroIntro(hero.root, heroOptions(hero));
        await flush();
        await advance(atMs);
        if (pausedFirst) instance.pause();

        instance.destroy();
        expect(hero.name.destroy, when).toHaveBeenCalledTimes(1);
        expectNothingPending();
      }
    });

    it('S-hero-intro: destroy() removes only the styles the entry set and keeps those that other code set on the same elements', async () => {
      for (const destroyAtMs of [400, 2000]) {
        document.body.innerHTML = '';
        const hero = createHero();
        // Styles from the page before the entry, and from other code while it runs.
        hero.glow.setAttribute('style', 'color: red;');
        hero.figure.setAttribute('style', 'opacity: 0.8;');
        const instance = heroIntro(hero.root, heroOptions(hero));
        await flush();
        await advance(100);
        hero.texts[0].style.color = 'blue';
        hero.figure.style.color = 'green';
        await advance(destroyAtMs - 100);

        instance.destroy();
        const at = `destroyed at ${destroyAtMs} ms`;
        expect(hero.glow.getAttribute('style'), at).toBe('color: red;');
        expect(hero.figure.getAttribute('style'), at).toBe('opacity: 0.8; color: green;');
        expect(hero.texts[0].getAttribute('style'), at).toBe('color: blue;');
        for (const text of hero.texts.slice(1)) expect(text.getAttribute('style'), at).toBeNull();
        expectNothingPending();
      }
    });
  });

  it('NOTES: without any of its pieces (glow, name, figure, texts, word rotation), the entry does nothing', async () => {
    for (const missing of ['glow', 'name', 'figure', 'texts', 'wordRotate'] as const) {
      const hero = createHero();
      const fontsReady = vi.fn(() => Promise.resolve());
      const instance = heroIntro(hero.root, { ...heroOptions(hero, { deps: { fontsReady } }), [missing]: undefined });
      await flush();
      await advance(1500);

      expect(fontsReady, missing).not.toHaveBeenCalled();
      expect(hero.name.play, missing).not.toHaveBeenCalled();
      expect(hero.word.resume, missing).not.toHaveBeenCalled();
      for (const el of [hero.glow, hero.figure, ...hero.texts]) expect(el.getAttribute('style'), missing).toBeNull();
      expect(instance).toEqual({ destroy: expect.any(Function), pause: expect.any(Function), resume: expect.any(Function) });
    }
  });
});
