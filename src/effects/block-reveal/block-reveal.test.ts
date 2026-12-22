import { gsap } from 'gsap';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { blockReveal, type BlockRevealDeps, type LineRect } from './block-reveal';

const COVER = '[data-block-reveal-cover]';

const TWO_LINES: LineRect[] = [
  { top: 0, left: 0, width: 300, height: 20 },
  { top: 20, left: 0, width: 180, height: 20 },
];

const THREE_LINES: LineRect[] = [
  { top: 0, left: 0, width: 300, height: 20 },
  { top: 20, left: 0, width: 280, height: 20 },
  { top: 40, left: 0, width: 120, height: 20 },
];

function createBlock(): HTMLElement {
  const el = document.createElement('p');
  el.innerHTML = 'Some <a href="#x">linked</a> and <strong>bold</strong> <em>text</em>.';
  document.body.append(el);
  return el;
}

function createDeps(overrides: Partial<BlockRevealDeps> = {}) {
  const stopEnter = vi.fn();
  const stopResize = vi.fn();
  const deps: BlockRevealDeps = {
    measureLines: () => TWO_LINES,
    onEnterViewport: () => stopEnter,
    onResize: () => stopResize,
    prefersReducedMotion: () => false,
    isInViewport: () => false,
    fontsReady: () => new Promise(() => {}),
    ...overrides,
  };
  return { deps, stopEnter, stopResize };
}

/** Pauses every animation on the covers and lets the test seek them on a shared clock. */
function coverAnimations(covers: Element[]) {
  const tweens = gsap.getTweensOf(covers);
  const start = Math.min(...tweens.map((t) => t.startTime()));
  tweens.forEach((t) => t.pause());
  const end = Math.max(...tweens.map((t) => t.startTime() + t.totalDuration()));
  return {
    count: tweens.length,
    /** Seconds from the first cover starting to the last one finishing. */
    total: end - start,
    seek(time: number) {
      tweens.forEach((t) => {
        const local = time - (t.startTime() - start);
        t.totalTime(Math.max(0, Math.min(local, t.totalDuration())));
      });
    },
  };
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

const scaleX = (el: Element) => Number(gsap.getProperty(el, 'scaleX'));

/** Lets pending promise callbacks run, and gives Node a macrotask to report unhandled rejections. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

afterEach(() => {
  vi.useRealTimers();
  gsap.globalTimeline.clear();
  document.body.innerHTML = '';
});

describe('blockReveal', () => {
  it('S-block-reveal: before entering the viewport, each measured line is covered by a rectangle of its width', () => {
    const el = createBlock();
    const { deps } = createDeps();

    blockReveal(el, { deps });

    const covers = Array.from(el.querySelectorAll<HTMLElement>(COVER));
    expect(covers).toHaveLength(TWO_LINES.length);
    covers.forEach((cover, i) => {
      const line = TWO_LINES[i];
      expect(cover.style.position).toBe('absolute');
      expect(cover.style.top).toBe(`${line.top}px`);
      expect(cover.style.left).toBe(`${line.left}px`);
      expect(cover.style.width).toBe(`${line.width}px`);
      expect(cover.style.height).toBe(`${line.height}px`);
    });
  });

  it('S-block-reveal: covers take their color from the section CSS token, not from the module', () => {
    const defaultEl = createBlock();
    blockReveal(defaultEl, { deps: createDeps().deps });
    expect(defaultEl.querySelectorAll(COVER)).toHaveLength(2);
    defaultEl.querySelectorAll<HTMLElement>(COVER).forEach((cover) => {
      expect(cover.style.backgroundColor).toBe('var(--block-reveal-cover)');
    });

    const customEl = createBlock();
    blockReveal(customEl, { coverVar: '--hero-cover', deps: createDeps().deps });
    expect(customEl.querySelectorAll(COVER)).toHaveLength(2);
    customEl.querySelectorAll<HTMLElement>(COVER).forEach((cover) => {
      expect(cover.style.backgroundColor).toBe('var(--hero-cover)');
    });
  });

  it('S-block-reveal: on entering the viewport, each cover shrinks left to right and lines start top to bottom', () => {
    const el = createBlock();
    let enterViewport: (() => void) | undefined;
    const { deps } = createDeps({
      measureLines: () => THREE_LINES,
      onEnterViewport: (_el, cb) => {
        enterViewport = cb;
        return () => {};
      },
    });

    blockReveal(el, { duration: 0.6, stagger: 0.08, deps });
    const covers = Array.from(el.querySelectorAll<HTMLElement>(COVER));
    expect(gsap.getTweensOf(covers)).toHaveLength(0);

    enterViewport?.();
    const reveal = coverAnimations(covers);
    expect(reveal.count).toBeGreaterThan(0);

    // Shrinking toward the right edge uncovers the text in reading order.
    covers.forEach((cover) => expect(cover.style.transformOrigin).toMatch(/^right/));

    reveal.seek(0.05);
    expect(scaleX(covers[0])).toBeLessThan(1);
    expect(scaleX(covers[2])).toBe(1);

    reveal.seek(0.3);
    const [first, second, third] = covers.map(scaleX);
    expect(first).toBeLessThan(second);
    expect(second).toBeLessThan(third);

    reveal.seek(10);
    covers.forEach((cover) => expect(scaleX(cover)).toBe(0));
  });

  it('S-block-reveal: the text is never semitransparent during the reveal', () => {
    const el = createBlock();
    let enterViewport: (() => void) | undefined;
    const { deps } = createDeps({
      measureLines: () => THREE_LINES,
      onEnterViewport: (_el, cb) => {
        enterViewport = cb;
        return () => {};
      },
    });

    blockReveal(el, { deps });
    const covers = Array.from(el.querySelectorAll<HTMLElement>(COVER));
    expect(covers).toHaveLength(THREE_LINES.length);
    enterViewport?.();
    const reveal = coverAnimations(covers);

    for (const time of [0, 0.1, 0.3, 0.5, 0.7]) {
      reveal.seek(time);
      expect(el.style.opacity).toBe('');
      covers.forEach((cover) => expect(Number(gsap.getProperty(cover, 'opacity'))).toBe(1));
    }
  });

  it('S-block-reveal: links and formatting inside the block are kept and usable before, during and after the reveal', () => {
    const el = createBlock();
    const original = el.cloneNode(true);
    const link = el.querySelector('a');
    let enterViewport: (() => void) | undefined;
    const { deps } = createDeps({
      onEnterViewport: (_el, cb) => {
        enterViewport = cb;
        return () => {};
      },
    });

    /** The block without the covers and the effect's inline position. */
    const textMarkup = () => {
      const copy = el.cloneNode(true) as HTMLElement;
      copy.querySelectorAll(COVER).forEach((cover) => cover.remove());
      copy.removeAttribute('style');
      return copy;
    };

    blockReveal(el, { deps });
    const covers = Array.from(el.querySelectorAll<HTMLElement>(COVER));
    expect(covers).toHaveLength(2);
    // Covers never intercept clicks, so links stay usable while covered.
    covers.forEach((cover) => expect(cover.style.pointerEvents).toBe('none'));
    expect(textMarkup().isEqualNode(original)).toBe(true);

    enterViewport?.();
    const reveal = coverAnimations(covers);
    reveal.seek(0.3);
    expect(textMarkup().isEqualNode(original)).toBe(true);
    expect(el.querySelector('a')).toBe(link);

    reveal.seek(10);
    expect(el.isEqualNode(original)).toBe(true);
    expect(el.querySelector('a')).toBe(link);
  });

  it('S-block-reveal: a screen reader reads the block as continuous text before, during and after the reveal', () => {
    const el = createBlock();
    const text = el.textContent;
    let enterViewport: (() => void) | undefined;
    const { deps } = createDeps({
      onEnterViewport: (_el, cb) => {
        enterViewport = cb;
        return () => {};
      },
    });

    /** The block keeps its own semantics: the effect adds no aria attributes or role to it. */
    const expectContinuousText = () => {
      expect(el.textContent).toBe(text);
      expect(el.getAttributeNames().filter((name) => name.startsWith('aria-') || name === 'role')).toEqual([]);
      el.querySelectorAll(COVER).forEach((cover) => expect(cover.getAttribute('aria-hidden')).toBe('true'));
    };

    blockReveal(el, { deps });
    const covers = Array.from(el.querySelectorAll<HTMLElement>(COVER));
    expect(covers).toHaveLength(2);
    expectContinuousText();

    enterViewport?.();
    const reveal = coverAnimations(covers);
    reveal.seek(0.3);
    expectContinuousText();

    reveal.seek(10);
    expectContinuousText();
  });

  it('S-block-reveal: with reduced motion, the text is fully visible and has no covers', () => {
    const el = createBlock();
    const original = el.cloneNode(true);
    const onEnterViewport = vi.fn(() => () => {});
    const onResize = vi.fn(() => () => {});
    const { deps } = createDeps({
      prefersReducedMotion: () => true,
      onEnterViewport,
      onResize,
    });

    const instance = blockReveal(el, { deps });
    expect(el.querySelectorAll(COVER)).toHaveLength(0);
    expect(el.isEqualNode(original)).toBe(true);

    instance.destroy();
    expect(el.isEqualNode(original)).toBe(true);
    // No listeners are ever opened, so none can be left behind.
    expect(onEnterViewport).not.toHaveBeenCalled();
    expect(onResize).not.toHaveBeenCalled();
  });

  it('NOTES: a block already in the viewport at init is shown without the effect', () => {
    const el = createBlock();
    const original = el.cloneNode(true);
    const onEnterViewport = vi.fn(() => () => {});
    const onResize = vi.fn(() => () => {});
    const { deps } = createDeps({
      isInViewport: () => true,
      onEnterViewport,
      onResize,
    });

    const instance = blockReveal(el, { deps });
    expect(el.querySelectorAll(COVER)).toHaveLength(0);
    expect(el.isEqualNode(original)).toBe(true);

    instance.destroy();
    expect(el.isEqualNode(original)).toBe(true);
    // No listeners are ever opened, so none can be left behind.
    expect(onEnterViewport).not.toHaveBeenCalled();
    expect(onResize).not.toHaveBeenCalled();
  });

  it('NOTES: lines are re-measured after fonts are ready, before the reveal', async () => {
    const el = createBlock();
    let lines = TWO_LINES;
    const fonts = deferred();
    const { deps } = createDeps({
      measureLines: () => lines,
      fontsReady: () => fonts.promise,
    });

    blockReveal(el, { deps });
    expect(el.querySelectorAll(COVER)).toHaveLength(TWO_LINES.length);

    lines = THREE_LINES;
    fonts.resolve();
    await fonts.promise;

    const covers = Array.from(el.querySelectorAll<HTMLElement>(COVER));
    expect(covers).toHaveLength(THREE_LINES.length);
    covers.forEach((cover, i) => {
      const line = THREE_LINES[i];
      expect(cover.style.top).toBe(`${line.top}px`);
      expect(cover.style.left).toBe(`${line.left}px`);
      expect(cover.style.width).toBe(`${line.width}px`);
      expect(cover.style.height).toBe(`${line.height}px`);
    });
  });

  it('NOTES: fonts becoming ready after the reveal has started do not trigger a re-measure', async () => {
    const el = createBlock();
    let lines = TWO_LINES;
    const fonts = deferred();
    let enterViewport: (() => void) | undefined;
    const { deps } = createDeps({
      measureLines: () => lines,
      fontsReady: () => fonts.promise,
      onEnterViewport: (_el, cb) => {
        enterViewport = cb;
        return () => {};
      },
    });

    blockReveal(el, { deps });
    const covers = Array.from(el.querySelectorAll<HTMLElement>(COVER));
    enterViewport?.();
    coverAnimations(covers).seek(0.1);

    lines = THREE_LINES;
    fonts.resolve();
    await fonts.promise;

    const after = Array.from(el.querySelectorAll<HTMLElement>(COVER));
    expect(after).toEqual(covers);
    expect(gsap.getTweensOf(after)).toHaveLength(1);
  });

  it('NOTES: fonts becoming ready after destroy() do not cover the block again', async () => {
    const el = createBlock();
    const original = el.cloneNode(true);
    const fonts = deferred();
    const { deps } = createDeps({ fontsReady: () => fonts.promise });

    const instance = blockReveal(el, { deps });
    instance.destroy();

    fonts.resolve();
    await fonts.promise;

    expect(el.querySelectorAll(COVER)).toHaveLength(0);
    expect(el.isEqualNode(original)).toBe(true);
  });

  it('NOTES: if waiting for fonts fails, the covers keep their first measurement', async () => {
    const unhandled = vi.fn();
    nodeProcess.on('unhandledRejection', unhandled);
    try {
      const el = createBlock();
      let lines = TWO_LINES;
      const { deps } = createDeps({
        measureLines: () => lines,
        fontsReady: () => Promise.reject(new Error('fonts failed')),
      });

      blockReveal(el, { deps });
      lines = THREE_LINES;
      // Let the rejection settle and give Node a macrotask to report it if unhandled.
      await new Promise((resolve) => setTimeout(resolve, 0));

      const covers = Array.from(el.querySelectorAll<HTMLElement>(COVER));
      expect(covers).toHaveLength(TWO_LINES.length);
      covers.forEach((cover, i) => expect(cover.style.width).toBe(`${TWO_LINES[i].width}px`));
      expect(unhandled).not.toHaveBeenCalled();
    } finally {
      nodeProcess.off('unhandledRejection', unhandled);
    }
  });

  it('S-block-reveal: by default, a 3-line block reveals in 0.5 to 1 s, with ease-out and a top-to-bottom stagger', () => {
    const el = createBlock();
    let enterViewport: (() => void) | undefined;
    const { deps } = createDeps({
      measureLines: () => THREE_LINES,
      onEnterViewport: (_el, cb) => {
        enterViewport = cb;
        return () => {};
      },
    });

    blockReveal(el, { deps });
    const covers = Array.from(el.querySelectorAll<HTMLElement>(COVER));
    enterViewport?.();
    const reveal = coverAnimations(covers);
    expect(reveal.count).toBeGreaterThan(0);

    expect(reveal.total).toBeGreaterThanOrEqual(0.5);
    expect(reveal.total).toBeLessThanOrEqual(1);

    // Staggered: the last line has not started when the first one already has.
    reveal.seek(0.05);
    expect(scaleX(covers[0])).toBeLessThan(1);
    expect(scaleX(covers[2])).toBe(1);

    // Ease-out (starts fast, slows down): the uncovered fraction grows less in the
    // second 0.1 s than in the first.
    const uncovered = (time: number) => {
      reveal.seek(time);
      return 1 - scaleX(covers[0]);
    };
    const firstStep = uncovered(0.1);
    const secondStep = uncovered(0.2) - firstStep;
    expect(secondStep).toBeLessThan(firstStep);
  });

  it('S-block-reveal: after being revealed once, entering the viewport again does not repeat it', () => {
    const el = createBlock();
    let enterViewport: (() => void) | undefined;
    const { deps } = createDeps({
      onEnterViewport: (_el, cb) => {
        enterViewport = cb;
        return () => {};
      },
    });

    blockReveal(el, { deps });
    const covers = Array.from(el.querySelectorAll<HTMLElement>(COVER));

    enterViewport?.();
    coverAnimations(covers).seek(10);
    const before = gsap.getTweensOf(covers).length;
    enterViewport?.();

    expect(gsap.getTweensOf(covers)).toHaveLength(before);
  });

  it('S-block-reveal: when the reveal finishes, the text returns to its normal markup and listeners stop', () => {
    const el = createBlock();
    const original = el.cloneNode(true);
    let enterViewport: (() => void) | undefined;
    const stopEnter = vi.fn();
    const { deps, stopResize } = createDeps({
      onEnterViewport: (_el, cb) => {
        enterViewport = cb;
        return stopEnter;
      },
    });

    blockReveal(el, { deps });
    const covers = Array.from(el.querySelectorAll<HTMLElement>(COVER));
    enterViewport?.();
    coverAnimations(covers).seek(10);

    expect(el.querySelectorAll(COVER)).toHaveLength(0);
    expect(el.isEqualNode(original)).toBe(true);
    expect(stopEnter).toHaveBeenCalledTimes(1);
    expect(stopResize).toHaveBeenCalledTimes(1);
  });

  it('S-block-reveal: if the width changes after the reveal, the text reflows as normal text with no line covers', () => {
    const el = createBlock();
    const original = el.cloneNode(true);
    let lines = TWO_LINES;
    let enterViewport: (() => void) | undefined;
    let resize: (() => void) | undefined;
    const { deps } = createDeps({
      measureLines: () => lines,
      onEnterViewport: (_el, cb) => {
        enterViewport = cb;
        return () => {};
      },
      // Keeps the callback even after cancellation, to simulate a late resize event.
      onResize: (_el, cb) => {
        resize = cb;
        return () => {};
      },
    });

    blockReveal(el, { deps });
    const covers = Array.from(el.querySelectorAll<HTMLElement>(COVER));
    enterViewport?.();
    coverAnimations(covers).seek(10);

    lines = THREE_LINES;
    resize?.();

    expect(el.querySelectorAll(COVER)).toHaveLength(0);
    expect(el.isEqualNode(original)).toBe(true);
  });

  it('S-block-reveal: if the width changes before the reveal, the covers are recalculated to fit the lines', () => {
    const el = createBlock();
    let lines = TWO_LINES;
    let resize: (() => void) | undefined;
    const { deps } = createDeps({
      measureLines: () => lines,
      onResize: (_el, cb) => {
        resize = cb;
        return () => {};
      },
    });

    blockReveal(el, { deps });
    expect(el.querySelectorAll(COVER)).toHaveLength(TWO_LINES.length);

    lines = THREE_LINES;
    resize?.();

    const covers = Array.from(el.querySelectorAll<HTMLElement>(COVER));
    expect(covers).toHaveLength(THREE_LINES.length);
    covers.forEach((cover, i) => {
      const line = THREE_LINES[i];
      expect(cover.style.top).toBe(`${line.top}px`);
      expect(cover.style.left).toBe(`${line.left}px`);
      expect(cover.style.width).toBe(`${line.width}px`);
      expect(cover.style.height).toBe(`${line.height}px`);
    });
  });

  it('NOTES: a width change during the reveal animation is ignored', () => {
    const el = createBlock();
    let lines = TWO_LINES;
    let enterViewport: (() => void) | undefined;
    let resize: (() => void) | undefined;
    const { deps } = createDeps({
      measureLines: () => lines,
      onEnterViewport: (_el, cb) => {
        enterViewport = cb;
        return () => {};
      },
      onResize: (_el, cb) => {
        resize = cb;
        return () => {};
      },
    });

    blockReveal(el, { deps });
    const covers = Array.from(el.querySelectorAll<HTMLElement>(COVER));
    enterViewport?.();
    coverAnimations(covers).seek(0.1);

    lines = THREE_LINES;
    resize?.();

    const after = Array.from(el.querySelectorAll<HTMLElement>(COVER));
    expect(after).toEqual(covers);
    expect(gsap.getTweensOf(after)).toHaveLength(1);
  });

  it('S-block-reveal: destroy() removes the covers and restores the original text', () => {
    const el = createBlock();
    const original = el.cloneNode(true);
    const { deps } = createDeps();

    const instance = blockReveal(el, { deps });
    expect(el.querySelectorAll(COVER)).toHaveLength(2);
    expect(el.style.position).toBe('relative');

    instance.destroy();

    expect(el.querySelectorAll(COVER)).toHaveLength(0);
    expect(el.style.position).toBe('');
    expect(el.isEqualNode(original)).toBe(true);
  });

  it('S-block-reveal: destroy() stops listening for viewport entry', () => {
    const el = createBlock();
    const { deps, stopEnter } = createDeps();

    const instance = blockReveal(el, { deps });
    expect(stopEnter).not.toHaveBeenCalled();

    instance.destroy();

    expect(stopEnter).toHaveBeenCalledTimes(1);
  });

  it('S-block-reveal: destroy() stops listening for resize', () => {
    const el = createBlock();
    const { deps, stopResize } = createDeps();

    const instance = blockReveal(el, { deps });
    expect(stopResize).not.toHaveBeenCalled();

    instance.destroy();

    expect(stopResize).toHaveBeenCalledTimes(1);
  });

  it('S-block-reveal: destroy() is idempotent', () => {
    const el = createBlock();
    const original = el.cloneNode(true);
    const { deps, stopEnter, stopResize } = createDeps();

    const instance = blockReveal(el, { deps });
    instance.destroy();
    instance.destroy();

    expect(stopEnter).toHaveBeenCalledTimes(1);
    expect(stopResize).toHaveBeenCalledTimes(1);
    expect(el.isEqualNode(original)).toBe(true);
  });

  it('S-block-reveal: destroy() after the reveal has finished does nothing more', () => {
    const el = createBlock();
    const original = el.cloneNode(true);
    let enterViewport: (() => void) | undefined;
    const stopEnter = vi.fn();
    const { deps, stopResize } = createDeps({
      onEnterViewport: (_el, cb) => {
        enterViewport = cb;
        return stopEnter;
      },
    });

    const instance = blockReveal(el, { deps });
    const covers = Array.from(el.querySelectorAll<HTMLElement>(COVER));
    enterViewport?.();
    coverAnimations(covers).seek(10);

    instance.destroy();

    expect(stopEnter).toHaveBeenCalledTimes(1);
    expect(stopResize).toHaveBeenCalledTimes(1);
    expect(el.isEqualNode(original)).toBe(true);
  });

  it('S-block-reveal: destroy() during the reveal stops the animation', () => {
    const el = createBlock();
    const original = el.cloneNode(true);
    let enterViewport: (() => void) | undefined;
    const stopEnter = vi.fn();
    const { deps, stopResize } = createDeps({
      onEnterViewport: (_el, cb) => {
        enterViewport = cb;
        return stopEnter;
      },
    });

    const instance = blockReveal(el, { deps });
    const covers = Array.from(el.querySelectorAll<HTMLElement>(COVER));
    enterViewport?.();
    coverAnimations(covers).seek(0.1);

    instance.destroy();

    expect(gsap.getTweensOf(covers)).toHaveLength(0);
    expect(el.isEqualNode(original)).toBe(true);
    // Stopping must not complete the animation: cleanup runs once, not twice.
    expect(stopEnter).toHaveBeenCalledTimes(1);
    expect(stopResize).toHaveBeenCalledTimes(1);
  });

  // Restore only `position` (drop the attribute if it ends up empty) so other code's changes survive.
  it('S-block-reveal: destroy() keeps style changes made by others while active', () => {
    const el = createBlock();
    const { deps } = createDeps();

    const instance = blockReveal(el, { deps });
    el.style.color = 'blue';

    instance.destroy();

    expect(el.style.color).toBe('blue');
    expect(el.style.position).toBe('');
  });

  it('S-block-reveal: destroy() keeps an existing empty style attribute', () => {
    const el = createBlock();
    el.setAttribute('style', '');
    const original = el.cloneNode(true);
    const { deps } = createDeps();

    const instance = blockReveal(el, { deps });
    instance.destroy();

    expect(el.getAttribute('style')).toBe('');
    expect(el.isEqualNode(original)).toBe(true);
  });
});

describe('blockReveal play()', () => {
  it('NOTES: with the default trigger, play() is present and does nothing', () => {
    const el = createBlock();
    let enterViewport: (() => void) | undefined;
    const { deps } = createDeps({
      onEnterViewport: (_el, cb) => {
        enterViewport = cb;
        return () => {};
      },
    });

    const instance = blockReveal(el, { deps });
    const covers = Array.from(el.querySelectorAll<HTMLElement>(COVER));
    instance.play();

    expect(gsap.getTweensOf(covers)).toHaveLength(0);
    expect(el.querySelectorAll(COVER)).toHaveLength(TWO_LINES.length);

    // play() did not use up the single reveal: entering the viewport still starts it.
    enterViewport?.();
    expect(gsap.getTweensOf(covers).length).toBeGreaterThan(0);
  });

  it('NOTES: with the default trigger, play() does nothing on a block shown without the effect', () => {
    for (const overrides of [{ prefersReducedMotion: () => true }, { isInViewport: () => true }]) {
      const el = createBlock();
      const original = el.cloneNode(true);

      const instance = blockReveal(el, { deps: createDeps(overrides).deps });
      instance.play();

      expect(el.isEqualNode(original)).toBe(true);
    }
  });

  it('NOTES: with the manual trigger, viewport entry is never listened to', () => {
    const el = createBlock();
    const onEnterViewport = vi.fn(() => () => {});
    const { deps } = createDeps({ onEnterViewport });

    const instance = blockReveal(el, { trigger: 'manual', deps });
    instance.destroy();

    expect(onEnterViewport).not.toHaveBeenCalled();
  });

  it('S-block-reveal: calling play() several times does the same as calling it once: the reveal happens only once', async () => {
    const el = createBlock();
    const { deps } = createDeps({ fontsReady: () => Promise.resolve() });

    const instance = blockReveal(el, { trigger: 'manual', deps });
    await settle();
    const covers = Array.from(el.querySelectorAll<HTMLElement>(COVER));

    instance.play();
    const reveal = coverAnimations(covers);
    expect(reveal.count).toBe(1);
    reveal.seek(0.3);
    const midway = covers.map(scaleX);

    instance.play();
    instance.play();
    // Neither a second animation nor a restart of the first one.
    expect(gsap.getTweensOf(covers)).toHaveLength(1);
    expect(covers.map(scaleX)).toEqual(midway);

    reveal.seek(10);
    expect(el.querySelectorAll(COVER)).toHaveLength(0);
    instance.play();
    expect(gsap.getTweensOf(covers)).toHaveLength(0);
    expect(el.querySelectorAll(COVER)).toHaveLength(0);
  });

  it('S-block-reveal: if play() is called before the covers are ready, the call is kept and the reveal starts as soon as they are', async () => {
    const el = createBlock();
    let lines = TWO_LINES;
    const fonts = deferred();
    const { deps } = createDeps({
      measureLines: () => lines,
      fontsReady: () => fonts.promise,
    });

    const instance = blockReveal(el, { trigger: 'manual', deps });
    const early = Array.from(el.querySelectorAll<HTMLElement>(COVER));
    instance.play();
    await settle();

    // Not ready yet: the covers stay still.
    expect(gsap.getTweensOf(early)).toHaveLength(0);
    early.forEach((cover) => expect(scaleX(cover)).toBe(1));

    lines = THREE_LINES;
    fonts.resolve();
    await settle();

    // Ready: re-measured with the final fonts, then revealed.
    const covers = Array.from(el.querySelectorAll<HTMLElement>(COVER));
    expect(covers).toHaveLength(THREE_LINES.length);
    expect(coverAnimations(covers).count).toBe(1);
  });

  it('S-block-reveal: the default trigger is viewport entry; without the option, the effect behaves as in the earlier criteria', () => {
    for (const options of [{}, { trigger: 'enter' as const }]) {
      // Covered below the fold, revealed on viewport entry.
      const el = createBlock();
      let enterViewport: (() => void) | undefined;
      const onEnterViewport = vi.fn((_el: HTMLElement, cb: () => void) => {
        enterViewport = cb;
        return () => {};
      });
      blockReveal(el, { ...options, deps: createDeps({ onEnterViewport }).deps });
      const covers = Array.from(el.querySelectorAll<HTMLElement>(COVER));
      expect(covers).toHaveLength(TWO_LINES.length);
      expect(onEnterViewport).toHaveBeenCalledTimes(1);
      enterViewport?.();
      expect(coverAnimations(covers).count).toBe(1);

      // Already visible at init: shown without the effect.
      const visible = createBlock();
      const original = visible.cloneNode(true);
      blockReveal(visible, { ...options, deps: createDeps({ isInViewport: () => true }).deps });
      expect(visible.isEqualNode(original)).toBe(true);
    }
  });

  describe('readiness limit', () => {
    /** Only the timers the effect uses: GSAP and the promises keep running for real. */
    const useFakeTimeouts = () => vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });

    it('NOTES: with fonts still loading, the covers are ready 800 ms after init, and an early play() starts then', async () => {
      useFakeTimeouts();
      const el = createBlock();
      const { deps } = createDeps(); // fontsReady never settles

      const instance = blockReveal(el, { trigger: 'manual', deps });
      const covers = Array.from(el.querySelectorAll<HTMLElement>(COVER));
      instance.play();

      await vi.advanceTimersByTimeAsync(799);
      expect(gsap.getTweensOf(covers)).toHaveLength(0);
      await vi.advanceTimersByTimeAsync(1);
      expect(gsap.getTweensOf(covers)).toHaveLength(1);
    });

    it('NOTES: the readiness limit is an option (readyTimeoutMs)', async () => {
      useFakeTimeouts();
      const el = createBlock();
      const { deps } = createDeps();

      const instance = blockReveal(el, { trigger: 'manual', readyTimeoutMs: 200, deps });
      const covers = Array.from(el.querySelectorAll<HTMLElement>(COVER));
      instance.play();

      await vi.advanceTimersByTimeAsync(199);
      expect(gsap.getTweensOf(covers)).toHaveLength(0);
      await vi.advanceTimersByTimeAsync(1);
      expect(gsap.getTweensOf(covers)).toHaveLength(1);
    });

    it('NOTES: fonts slower than the limit do not re-measure a reveal that has started', async () => {
      useFakeTimeouts();
      const el = createBlock();
      let lines = TWO_LINES;
      const fonts = deferred();
      const { deps } = createDeps({ measureLines: () => lines, fontsReady: () => fonts.promise });

      const instance = blockReveal(el, { trigger: 'manual', deps });
      const covers = Array.from(el.querySelectorAll<HTMLElement>(COVER));
      instance.play();
      await vi.advanceTimersByTimeAsync(800);
      expect(gsap.getTweensOf(covers)).toHaveLength(1);

      lines = THREE_LINES;
      fonts.resolve();
      await vi.advanceTimersByTimeAsync(0);

      expect(Array.from(el.querySelectorAll<HTMLElement>(COVER))).toEqual(covers);
      expect(gsap.getTweensOf(covers)).toHaveLength(1);
    });

    it('NOTES: fonts slower than the limit still re-measure the covers if play() has not been called yet', async () => {
      useFakeTimeouts();
      const el = createBlock();
      let lines = TWO_LINES;
      const fonts = deferred();
      const { deps } = createDeps({ measureLines: () => lines, fontsReady: () => fonts.promise });

      const instance = blockReveal(el, { trigger: 'manual', deps });
      await vi.advanceTimersByTimeAsync(800);

      lines = THREE_LINES;
      fonts.resolve();
      await vi.advanceTimersByTimeAsync(0);
      const covers = Array.from(el.querySelectorAll<HTMLElement>(COVER));
      expect(covers).toHaveLength(THREE_LINES.length);

      // Already ready, so play() starts at once, on the re-measured covers.
      instance.play();
      expect(coverAnimations(covers).count).toBe(1);
    });

    it('NOTES: if waiting for fonts fails, the covers are ready at once, with their first measurement', async () => {
      useFakeTimeouts();
      const el = createBlock();
      let lines = TWO_LINES;
      const { deps } = createDeps({
        measureLines: () => lines,
        fontsReady: () => Promise.reject(new Error('fonts failed')),
      });

      const instance = blockReveal(el, { trigger: 'manual', deps });
      const covers = Array.from(el.querySelectorAll<HTMLElement>(COVER));
      lines = THREE_LINES;
      instance.play();
      await vi.advanceTimersByTimeAsync(0);

      expect(Array.from(el.querySelectorAll<HTMLElement>(COVER))).toEqual(covers);
      expect(gsap.getTweensOf(covers)).toHaveLength(1);
    });
  });

  it('S-block-reveal: after destroy(), play() does nothing and does not throw', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });

    // Ready, then destroyed.
    const readyEl = createBlock();
    const readyOriginal = readyEl.cloneNode(true);
    const ready = blockReveal(readyEl, { trigger: 'manual', deps: createDeps({ fontsReady: () => Promise.resolve() }).deps });
    await vi.advanceTimersByTimeAsync(0);
    const readyCovers = Array.from(readyEl.querySelectorAll<HTMLElement>(COVER));
    ready.destroy();
    expect(() => ready.play()).not.toThrow();
    expect(gsap.getTweensOf(readyCovers)).toHaveLength(0);
    expect(readyEl.isEqualNode(readyOriginal)).toBe(true);

    // Played early, destroyed before ready: neither the fonts nor the limit start it later.
    const earlyEl = createBlock();
    const earlyOriginal = earlyEl.cloneNode(true);
    const fonts = deferred();
    const early = blockReveal(earlyEl, { trigger: 'manual', deps: createDeps({ fontsReady: () => fonts.promise }).deps });
    const earlyCovers = Array.from(earlyEl.querySelectorAll<HTMLElement>(COVER));
    early.play();
    early.destroy();
    // The readiness limit is cancelled too: nothing is left pending.
    expect(vi.getTimerCount()).toBe(0);
    expect(() => early.play()).not.toThrow();
    await vi.advanceTimersByTimeAsync(800);
    fonts.resolve();
    await vi.advanceTimersByTimeAsync(0);
    expect(gsap.getTweensOf(earlyCovers)).toHaveLength(0);
    expect(earlyEl.isEqualNode(earlyOriginal)).toBe(true);
  });
});

describe('blockReveal isRevealed()', () => {
  it('NOTES: isRevealed() is true only once the reveal has finished: not before, not during, not after destroy() cut it short, and not without the effect', async () => {
    // Manual trigger: false before play() and during the reveal, true once it has finished.
    const el = createBlock();
    const instance = blockReveal(el, { trigger: 'manual', deps: createDeps({ fontsReady: () => Promise.resolve() }).deps });
    expect(typeof instance.isRevealed).toBe('function');
    await settle();
    const covers = Array.from(el.querySelectorAll<HTMLElement>(COVER));
    expect(instance.isRevealed()).toBe(false);
    instance.play();
    const reveal = coverAnimations(covers);
    reveal.seek(0.3);
    expect(instance.isRevealed()).toBe(false);
    reveal.seek(10);
    expect(instance.isRevealed()).toBe(true);
    instance.destroy();
    expect(instance.isRevealed()).toBe(true);

    // Default trigger: true once the reveal started by viewport entry has finished.
    const entering = createBlock();
    let enterViewport: (() => void) | undefined;
    const byEntry = blockReveal(entering, {
      deps: createDeps({
        onEnterViewport: (_el, cb) => {
          enterViewport = cb;
          return () => {};
        },
      }).deps,
    });
    expect(byEntry.isRevealed()).toBe(false);
    enterViewport?.();
    coverAnimations(Array.from(entering.querySelectorAll(COVER))).seek(10);
    expect(byEntry.isRevealed()).toBe(true);

    // destroy() during the reveal: it never finished.
    const cut = createBlock();
    const cutShort = blockReveal(cut, { trigger: 'manual', deps: createDeps({ fontsReady: () => Promise.resolve() }).deps });
    await settle();
    cutShort.play();
    coverAnimations(Array.from(cut.querySelectorAll(COVER))).seek(0.3);
    cutShort.destroy();
    expect(cutShort.isRevealed()).toBe(false);

    // Shown without the effect: there is no reveal to finish.
    for (const overrides of [{ prefersReducedMotion: () => true }, { isInViewport: () => true }]) {
      const shown = blockReveal(createBlock(), { deps: createDeps(overrides).deps });
      expect(shown.isRevealed()).toBe(false);
    }
  });
});
