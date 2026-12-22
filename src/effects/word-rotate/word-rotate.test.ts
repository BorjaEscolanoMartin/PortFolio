import { afterEach, beforeEach, describe, expect, expectTypeOf, it, vi } from 'vitest';
import type { Effect, PausableEffect } from '../../lib/effect';
import { wordRotate } from './word-rotate';

function createLine(htmlWord = 'interfaces'): HTMLElement {
  document.body.innerHTML = `
    <p data-word-rotate>
      <span class="visually-hidden">Construyo interfaces y APIs con tests.</span>
      <span aria-hidden="true">Construyo <span data-word-rotate-word>${htmlWord}</span><span data-word-rotate-cursor></span></span>
    </p>`;
  return document.querySelector<HTMLElement>('[data-word-rotate]')!;
}

const wordOf = (el: HTMLElement) => el.querySelector('[data-word-rotate-word]')!.textContent;
const isBlinking = (el: HTMLElement) => el.querySelector('[data-word-rotate-cursor]')!.hasAttribute('data-word-rotate-blink');

interface Change {
  /** Milliseconds since the effect started. */
  at: number;
  text: string;
}

/** Runs the fake clock timer by timer for `ms` and records every change of the word. */
function recordChanges(el: HTMLElement, ms: number): Change[] {
  const start = Date.now();
  const changes: Change[] = [{ at: 0, text: wordOf(el) }];
  while (vi.getTimerCount() > 0) {
    vi.advanceTimersToNextTimer();
    const at = Date.now() - start;
    if (at > ms) break;
    const text = wordOf(el);
    if (text !== changes.at(-1)!.text) changes.push({ at, text });
  }
  return changes;
}

/** The complete words the line reached, in order. */
function completedWords(changes: Change[], words: string[]): string[] {
  return changes.map((change) => change.text).filter((text) => words.includes(text));
}

/** Changes every `step` ms from `start`, one per text: the expected letter-by-letter rhythm. */
function steps(start: number, step: number, texts: string[]): Change[] {
  return texts.map((text, i) => ({ at: start + i * step, text }));
}

/** "análisis" with a decomposed accent (NFD): "a" followed by U+0301 COMBINING ACUTE ACCENT. */
const NFD_ANALISIS = 'ana\u0301lisis';

/**
 * Deps whose viewport and tab state the test switches by hand, like the browser would.
 * Starts on screen and with the tab visible unless told otherwise.
 */
function controlledConditions({ inViewport = true, visible = true } = {}) {
  let viewportCb: ((inViewport: boolean) => void) | undefined;
  let visibilityCb: ((visible: boolean) => void) | undefined;
  const stopViewport = vi.fn();
  const stopVisibility = vi.fn();
  return {
    deps: {
      prefersReducedMotion: () => false,
      isInViewport: () => inViewport,
      onViewportChange: (_el: HTMLElement, cb: (inViewport: boolean) => void) => {
        viewportCb = cb;
        return stopViewport;
      },
      isPageVisible: () => visible,
      onVisibilityChange: (cb: (visible: boolean) => void) => {
        visibilityCb = cb;
        return stopVisibility;
      },
    },
    setInViewport: (value: boolean) => viewportCb!(value),
    setVisible: (value: boolean) => visibilityCb!(value),
    stopViewport,
    stopVisibility,
  };
}

describe('wordRotate', () => {
  // jsdom has no matchMedia: the real helper reads "no reduced motion" unless a test injects it.
  // jsdom has no layout nor IntersectionObserver either: this stand-in reports the line on
  // screen as soon as it is observed, like the browser's initial report (but synchronously).
  beforeEach(() => {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: false, media: query }));
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        readonly callback: IntersectionObserverCallback;
        constructor(callback: IntersectionObserverCallback) {
          this.callback = callback;
        }
        observe() {
          this.callback([{ isIntersecting: true } as IntersectionObserverEntry], this as unknown as IntersectionObserver);
        }
        unobserve() {}
        disconnect() {}
      },
    );
    // Nor document.fonts: these fonts never finish loading, unless a test injects fontsReady.
    Object.defineProperty(document, 'fonts', { configurable: true, value: { ready: new Promise(() => {}) } });
    // Nor ResizeObserver: this one never reports, so the width never changes.
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    delete (document as { fonts?: unknown }).fonts;
  });

  it('S-word-rotate: the module meets the Effect contract and adds pause() and resume()', () => {
    expectTypeOf(wordRotate).toMatchTypeOf<PausableEffect<{ words?: string[] }>>();
    expectTypeOf(wordRotate).toMatchTypeOf<Effect<{ words?: string[] }>>();

    const instance = wordRotate(createLine(), { words: ['interfaces', 'APIs con tests'] });

    expect(instance).toEqual({
      destroy: expect.any(Function),
      pause: expect.any(Function),
      resume: expect.any(Function),
    });
  });

  describe('loop', () => {
    afterEach(() => {
      vi.useRealTimers();
    });

    it('S-word-rotate: uses the words it receives at init; another list (for example, another language) rotates without changing the module', () => {
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance', 'Date'] });
      const spanish = ['interfaces', 'APIs con tests', 'análisis de datos'];
      const english = ['UIs', 'tested APIs', 'data analysis'];

      const spanishLine = createLine('interfaces');
      wordRotate(spanishLine, { words: spanish });
      expect(completedWords(recordChanges(spanishLine, 30_000), spanish).slice(0, 7)).toEqual([
        ...spanish,
        ...spanish,
        'interfaces',
      ]);

      vi.clearAllTimers();
      const englishLine = createLine('UIs');
      wordRotate(englishLine, { words: english });
      expect(completedWords(recordChanges(englishLine, 30_000), english).slice(0, 7)).toEqual([
        ...english,
        ...english,
        'UIs',
      ]);
    });

    it('S-word-rotate: with the default options, the rhythm is 35 ms per erased letter, a 150 ms pause, 55 ms per typed letter and a 1600 ms hold', () => {
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance', 'Date'] });
      expect(NFD_ANALISIS.normalize('NFC')).not.toBe(NFD_ANALISIS);
      const line = createLine('interfaces');
      wordRotate(line, { words: ['interfaces', NFD_ANALISIS] });

      // The decomposed "á" is typed and erased as one letter: "ana" never shows on its own.
      const accented = ['a', 'an', 'ana\u0301', 'ana\u0301l', 'ana\u0301li', 'ana\u0301lis', 'ana\u0301lisi', NFD_ANALISIS];
      const interfaces = ['i', 'in', 'int', 'inte', 'inter', 'interf', 'interfa', 'interfac', 'interface', 'interfaces'];
      expect(recordChanges(line, 6540)).toEqual([
        { at: 0, text: 'interfaces' },
        // Hold 1600 ms, then erase: one letter every 35 ms.
        ...steps(1600, 35, [...interfaces.slice(0, -1).reverse(), '']),
        // 150 ms pause after the last erased letter, then type: one letter every 55 ms.
        ...steps(1915 + 150, 55, accented),
        // Hold 1600 ms after the last typed letter, then erase again.
        ...steps(2450 + 1600, 35, [...accented.slice(0, -1).reverse(), '']),
        ...steps(4295 + 150, 55, interfaces),
        { at: 4940 + 1600, text: 'interface' },
      ]);
    });

    it('S-word-rotate: the four durations can be changed at init and the rhythm follows them', () => {
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance', 'Date'] });
      const line = createLine('interfaces');
      // Values unlike the defaults and unlike each other, so a swapped or ignored option shows.
      wordRotate(line, { words: ['interfaces', 'APIs'], eraseMs: 10, gapMs: 70, typeMs: 20, holdMs: 500 });

      const interfaces = ['i', 'in', 'int', 'inte', 'inter', 'interf', 'interfa', 'interfac', 'interface', 'interfaces'];
      const apis = ['A', 'AP', 'API', 'APIs'];
      expect(recordChanges(line, 2000)).toEqual([
        { at: 0, text: 'interfaces' },
        ...steps(500, 10, [...interfaces.slice(0, -1).reverse(), '']),
        ...steps(590 + 70, 20, apis),
        ...steps(720 + 500, 10, [...apis.slice(0, -1).reverse(), '']),
        ...steps(1250 + 70, 20, interfaces),
        { at: 1500 + 500, text: 'interface' },
      ]);
    });

    it('S-word-rotate: if the received list does not start with the HTML word, the loop starts with the HTML word and goes on with the list in its order', () => {
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance', 'Date'] });
      const words = ['interfaces', 'APIs con tests'];
      const line = createLine('soluciones con IA');
      wordRotate(line, { words });

      const loop = ['soluciones con IA', ...words];
      const changes = recordChanges(line, 30_000);
      // The first erase starts from the HTML word itself.
      expect(changes[1]).toEqual({ at: 1600, text: 'soluciones con I' });
      expect(completedWords(changes, loop).slice(0, 6)).toEqual([...loop, ...loop]);
    });

    it('S-word-rotate: if the HTML word appears later in the list, it moves to the start and shows once per lap; the comparison ignores outer and repeated spaces and is case-sensitive', () => {
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance', 'Date'] });

      // " APIs  con tests " matches "APIs con tests": both copies leave their place.
      const spaced = createLine('APIs con tests');
      wordRotate(spaced, { words: ['interfaces', ' APIs  con tests ', 'análisis de datos', 'APIs con tests'] });
      const spacedChanges = recordChanges(spaced, 30_000);
      expect(spacedChanges.map((change) => change.text)).not.toContain(' APIs  con tests ');
      expect(completedWords(spacedChanges, ['APIs con tests', 'interfaces', 'análisis de datos']).slice(0, 6)).toEqual([
        'APIs con tests', 'interfaces', 'análisis de datos',
        'APIs con tests', 'interfaces', 'análisis de datos',
      ]);

      // "apis con tests" does not match: case counts, so it stays in its place.
      vi.clearAllTimers();
      const cased = createLine('APIs con tests');
      wordRotate(cased, { words: ['interfaces', 'apis con tests'] });
      const loop = ['APIs con tests', 'interfaces', 'apis con tests'];
      expect(completedWords(recordChanges(cased, 30_000), loop).slice(0, 6)).toEqual([...loop, ...loop]);
    });

    it("S-word-rotate: if the loop has fewer than two distinct words, the effect does not animate: the HTML word stays and the cursor does not blink; the loop's words count, not the received list's", () => {
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance', 'Date'] });
      const cases: { name: string; options: { words?: string[] } }[] = [
        { name: 'no words option', options: {} },
        { name: 'empty list', options: { words: [] } },
        { name: 'only the HTML word', options: { words: ['interfaces'] } },
        { name: 'only the HTML word, with extra spaces', options: { words: ['  interfaces '] } },
        { name: 'the HTML word twice', options: { words: ['interfaces', 'interfaces'] } },
      ];

      for (const { name, options } of cases) {
        vi.clearAllTimers();
        const line = createLine('interfaces');
        const cursor = line.querySelector('[data-word-rotate-cursor]')!;
        const before = line.innerHTML;
        wordRotate(line, options);

        expect(vi.getTimerCount(), name).toBe(0);
        vi.advanceTimersByTime(30_000);
        expect(wordOf(line), name).toBe('interfaces');
        expect(cursor.hasAttribute('data-word-rotate-blink'), name).toBe(false);
        expect(line.innerHTML, name).toBe(before);
      }

      // One received word, but two in the loop once the HTML word is prepended: it animates.
      vi.clearAllTimers();
      const line = createLine('interfaces');
      wordRotate(line, { words: ['APIs'] });
      const loop = ['interfaces', 'APIs'];
      expect(completedWords(recordChanges(line, 30_000), loop).slice(0, 4)).toEqual([...loop, ...loop]);
    });

    it('NOTES: missing markup: without the word or the cursor element, the effect does not animate and returns an instance that does nothing', () => {
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance', 'Date'] });
      const cases = [
        { name: 'no word element', remove: '[data-word-rotate-word]' },
        { name: 'no cursor element', remove: '[data-word-rotate-cursor]' },
      ];

      for (const { name, remove } of cases) {
        vi.clearAllTimers();
        const line = createLine('interfaces');
        line.querySelector(remove)!.remove();
        const before = line.innerHTML;

        const instance = wordRotate(line, { words: ['interfaces', 'APIs con tests'] });
        expect(vi.getTimerCount(), name).toBe(0);
        instance.pause();
        instance.resume();
        vi.advanceTimersByTime(30_000);
        instance.destroy();

        expect(vi.getTimerCount(), name).toBe(0);
        expect(line.innerHTML, name).toBe(before);
      }
    });
  });
  describe('external pause', () => {
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance', 'Date'] });
    });
    afterEach(() => {
      vi.useRealTimers();
    });

    it('S-word-rotate: after pause() the text does not change and the cursor stays steady; after resume() it goes on from where it was (paused during the hold)', () => {
      const line = createLine('interfaces');
      const instance = wordRotate(line, { words: ['interfaces', 'APIs'] });

      vi.advanceTimersByTime(1000);
      expect(isBlinking(line)).toBe(true);
      instance.pause();
      expect(isBlinking(line)).toBe(false);
      vi.advanceTimersByTime(30_000);
      expect(wordOf(line)).toBe('interfaces');
      expect(isBlinking(line)).toBe(false);

      instance.resume();
      expect(isBlinking(line)).toBe(true);
      // Still the same lap: the next change erases the first letter of the HTML word.
      expect(recordChanges(line, 5000)[1].text).toBe('interface');
    });

    it('S-word-rotate: after pause() the text does not change and the cursor stays steady; after resume() it goes on from where it was (paused while erasing)', () => {
      const line = createLine('interfaces');
      const instance = wordRotate(line, { words: ['interfaces', 'APIs'] });

      // Erased letters at 1600, 1635 and 1670 ms; the next one is due at 1705 ms.
      vi.advanceTimersByTime(1700);
      expect(wordOf(line)).toBe('interfa');
      instance.pause();
      vi.advanceTimersByTime(30_000);
      expect(wordOf(line)).toBe('interfa');
      expect(isBlinking(line)).toBe(false);

      instance.resume();
      expect(isBlinking(line)).toBe(false);
      expect(recordChanges(line, 80).slice(0, 3)).toEqual([
        { at: 0, text: 'interfa' },
        { at: 5, text: 'interf' },
        { at: 40, text: 'inter' },
      ]);
    });

    it('S-word-rotate: pause() right after init prevents any visible change, the blink of the first hold included', () => {
      const line = createLine('interfaces');
      const before = line.innerHTML;
      const instance = wordRotate(line, { words: ['interfaces', 'APIs'] });
      instance.pause();

      expect(line.innerHTML).toBe(before);
      vi.advanceTimersByTime(30_000);
      expect(line.innerHTML).toBe(before);
      expect(isBlinking(line)).toBe(false);
    });

    it('S-word-rotate: if the animation stops during the hold, on resume it only waits for what was left (stopped at 1000 ms of a 1600 ms hold, it starts erasing 600 ms after resuming)', () => {
      const line = createLine('interfaces');
      const instance = wordRotate(line, { words: ['interfaces', 'APIs'] });

      vi.advanceTimersByTime(1000);
      instance.pause();
      vi.advanceTimersByTime(30_000);
      instance.resume();

      expect(recordChanges(line, 600).slice(0, 2)).toEqual([
        { at: 0, text: 'interfaces' },
        { at: 600, text: 'interface' },
      ]);
    });

    it('S-word-rotate: calling pause() or resume() several times in a row gives the same result as calling them once', () => {
      /** Pauses during the hold and while erasing, calling each method `times` times. */
      const run = (times: number) => {
        vi.clearAllTimers();
        const line = createLine('interfaces');
        const instance = wordRotate(line, { words: ['interfaces', 'APIs'] });
        const repeat = (call: () => void) => Array.from({ length: times }, call);
        const observed: unknown[] = [];

        vi.advanceTimersByTime(1000);
        repeat(() => instance.pause());
        vi.advanceTimersByTime(500);
        observed.push({ word: wordOf(line), blinking: isBlinking(line), timers: vi.getTimerCount() });
        repeat(() => instance.resume());
        observed.push({ word: wordOf(line), blinking: isBlinking(line), timers: vi.getTimerCount() });

        vi.advanceTimersByTime(700);
        repeat(() => instance.pause());
        vi.advanceTimersByTime(500);
        observed.push({ word: wordOf(line), blinking: isBlinking(line), timers: vi.getTimerCount() });
        repeat(() => instance.resume());
        observed.push(recordChanges(line, 3000));
        return observed;
      };

      const once = run(1);
      expect(once[1]).toEqual({ word: 'interfaces', blinking: true, timers: 1 });
      // An even and an odd count, so a method that toggles cannot pass by luck.
      expect(run(2)).toEqual(once);
      expect(run(3)).toEqual(once);
    });

    it('S-word-rotate: with reduced motion, or with a loop of fewer than two distinct words, pause() and resume() change nothing', () => {
      const cases = [
        { name: 'reduced motion', options: { words: ['interfaces', 'APIs'], deps: { prefersReducedMotion: () => true } } },
        { name: 'only the HTML word', options: { words: ['interfaces'] } },
      ];
      const calls: { name: string; run: (instance: { pause(): void; resume(): void }) => void }[] = [
        { name: 'pause', run: (instance) => instance.pause() },
        { name: 'resume', run: (instance) => instance.resume() },
        { name: 'pause then resume', run: (instance) => (instance.pause(), instance.resume()) },
        { name: 'resume then pause', run: (instance) => (instance.resume(), instance.pause()) },
      ];

      for (const { name, options } of cases) {
        for (const call of calls) {
          const label = `${name}, ${call.name}`;
          vi.clearAllTimers();
          const line = createLine('interfaces');
          const before = line.innerHTML;
          const instance = wordRotate(line, options);

          call.run(instance);
          expect(vi.getTimerCount(), label).toBe(0);
          vi.advanceTimersByTime(30_000);
          expect(line.innerHTML, label).toBe(before);
          expect(isBlinking(line), label).toBe(false);
        }
      }
    });

    it('S-word-rotate: it animates only when not paused from outside, on screen and with the tab visible; each condition is kept separately', () => {
      const line = createLine('interfaces');
      const conditions = controlledConditions();
      const instance = wordRotate(line, { words: ['interfaces', 'APIs'], deps: conditions.deps });
      /** Nothing changes while stopped: same text, steady cursor. */
      const expectStopped = () => {
        vi.advanceTimersByTime(30_000);
        expect(wordOf(line)).toBe('interfaces');
        expect(isBlinking(line)).toBe(false);
      };

      // 1000 ms into the 1600 ms hold, all three conditions go false.
      vi.advanceTimersByTime(1000);
      conditions.setInViewport(false);
      expectStopped();
      instance.pause();
      conditions.setVisible(false);
      expectStopped();

      // Lifting them one at a time: only the last one lets it go on.
      instance.resume();
      expectStopped();
      conditions.setInViewport(true);
      expectStopped();
      conditions.setVisible(true);
      expect(isBlinking(line)).toBe(true);
      // From where it was: 600 ms of the hold were left.
      expect(recordChanges(line, 600).slice(0, 2)).toEqual([
        { at: 0, text: 'interfaces' },
        { at: 600, text: 'interface' },
      ]);

      // The tab and the viewport coming back never lift the external pause.
      instance.pause();
      const pausedAt = wordOf(line);
      conditions.setVisible(false);
      conditions.setVisible(true);
      conditions.setInViewport(false);
      conditions.setInViewport(true);
      vi.advanceTimersByTime(30_000);
      expect(wordOf(line)).toBe(pausedAt);
      expect(isBlinking(line)).toBe(false);
    });

    it('S-word-rotate: resume() with the line off screen lifts the pause without animating, and the animation goes on by itself, from where it was, when the line shows again', () => {
      const line = createLine('interfaces');
      const conditions = controlledConditions();
      const instance = wordRotate(line, { words: ['interfaces', 'APIs'], deps: conditions.deps });

      vi.advanceTimersByTime(1000);
      instance.pause();
      conditions.setInViewport(false);
      instance.resume();
      vi.advanceTimersByTime(30_000);
      expect(wordOf(line)).toBe('interfaces');

      conditions.setInViewport(true);
      expect(recordChanges(line, 600).slice(0, 2)).toEqual([
        { at: 0, text: 'interfaces' },
        { at: 600, text: 'interface' },
      ]);
    });

    it('S-word-rotate: starting off screen or with the tab hidden, it does not animate until both hold', () => {
      for (const start of [{ inViewport: false }, { visible: false }]) {
        vi.clearAllTimers();
        const line = createLine('interfaces');
        const before = line.innerHTML;
        const conditions = controlledConditions(start);
        wordRotate(line, { words: ['interfaces', 'APIs'], deps: conditions.deps });

        vi.advanceTimersByTime(30_000);
        expect(line.innerHTML, JSON.stringify(start)).toBe(before);

        conditions.setInViewport(true);
        conditions.setVisible(true);
        expect(isBlinking(line), JSON.stringify(start)).toBe(true);
        expect(recordChanges(line, 1600)[1], JSON.stringify(start)).toEqual({ at: 1600, text: 'interface' });
      }
    });
  });
  describe('accessibility', () => {
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance', 'Date'] });
    });
    afterEach(() => {
      vi.useRealTimers();
    });

    /** Every aria-* and role attribute of the line and its descendants, plus the screen-reader text. */
    function screenReaderState(line: HTMLElement) {
      const attributes = [line, ...line.querySelectorAll('*')].flatMap((el, index) =>
        [...el.attributes]
          .filter((attr) => attr.name === 'role' || attr.name.startsWith('aria-'))
          .map((attr) => `${index} ${el.tagName} ${attr.name}=${attr.value}`),
      );
      // Readable text: every text node outside aria-hidden.
      const readable: string[] = [];
      const walker = document.createTreeWalker(line, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        if (!node.parentElement!.closest('[aria-hidden="true"]')) readable.push(node.textContent!);
      }
      return { attributes, readable: readable.join('') };
    }

    it('S-word-rotate: after init, during the loop, when paused and resumed and after destroy(), the screen-reader sentence and every aria-* and role attribute stay exactly as in the HTML', () => {
      const line = createLine('interfaces');
      line.setAttribute('role', 'group');
      line.setAttribute('aria-label', 'Construyo interfaces y APIs con tests.');
      const html = screenReaderState(line);
      expect(html.attributes.length).toBeGreaterThanOrEqual(3);
      expect(html.readable).toContain('APIs con tests');

      const instance = wordRotate(line, { words: ['interfaces', 'APIs con tests'] });
      expect(screenReaderState(line), 'after init').toEqual(html);

      // Every step of a whole lap and a half: holds, erasing, the gap and typing.
      for (let step = 0; step < 100 && vi.getTimerCount() > 0; step += 1) {
        vi.advanceTimersToNextTimer();
        expect(screenReaderState(line), `step ${step}`).toEqual(html);
      }

      instance.pause();
      expect(screenReaderState(line), 'paused').toEqual(html);
      instance.resume();
      expect(screenReaderState(line), 'resumed').toEqual(html);
      instance.destroy();
      expect(screenReaderState(line), 'destroyed').toEqual(html);
    });
  });
  describe('destroy', () => {
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance', 'Date'] });
    });
    afterEach(() => {
      vi.useRealTimers();
    });

    it('S-word-rotate: destroy() stops the timers and the observers, removes the listeners and leaves the element as in the HTML', () => {
      // During the hold (cursor blinking) and while erasing (word half erased).
      for (const at of [1000, 1700]) {
        vi.clearAllTimers();
        const line = createLine('interfaces');
        const html = line.innerHTML;
        const conditions = controlledConditions();
        const instance = wordRotate(line, { words: ['interfaces', 'APIs'], deps: conditions.deps });
        vi.advanceTimersByTime(at);
        expect(line.innerHTML, `${at} ms`).not.toBe(html);

        instance.destroy();
        expect(vi.getTimerCount(), `${at} ms`).toBe(0);
        expect(conditions.stopViewport, `${at} ms`).toHaveBeenCalledOnce();
        expect(conditions.stopVisibility, `${at} ms`).toHaveBeenCalledOnce();
        expect(line.innerHTML, `${at} ms`).toBe(html);

        // Nothing brings it back: not time, not the instance, not a late report.
        instance.pause();
        instance.resume();
        conditions.setInViewport(true);
        conditions.setVisible(true);
        vi.advanceTimersByTime(30_000);
        expect(vi.getTimerCount(), `${at} ms`).toBe(0);
        expect(line.innerHTML, `${at} ms`).toBe(html);
      }
    });
  });
  describe('reserved height', () => {
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance', 'Date'] });
    });
    afterEach(() => {
      vi.useRealTimers();
    });

    /** A measurement that depends on the word shown, and records what it saw on each call. */
    function fakeMeasure(heights: Record<string, number>) {
      const calls: { word: string; minHeight: string }[] = [];
      const measureHeight = (el: HTMLElement) => {
        const word = wordOf(el);
        calls.push({ word, minHeight: el.style.minHeight });
        return heights[word];
      };
      return { calls, measureHeight };
    }

    it('S-word-rotate: reserves, as min-height, the largest height the line reaches with any word of the loop, measured without its own reservation', () => {
      const line = createLine('interfaces');
      const measure = fakeMeasure({ interfaces: 40.5, 'productos web completos': 81, APIs: 40.5 });
      wordRotate(line, { words: ['interfaces', 'productos web completos', 'APIs'], deps: { measureHeight: measure.measureHeight } });

      expect(line.style.minHeight).toBe('81px');
      expect(measure.calls).toEqual([
        { word: 'interfaces', minHeight: '' },
        { word: 'productos web completos', minHeight: '' },
        { word: 'APIs', minHeight: '' },
      ]);
      // Measuring leaves the line showing the HTML word.
      expect(wordOf(line)).toBe('interfaces');
    });

    it('S-word-rotate: destroy() restores the style: an inline min-height gets its value back, and the style attribute is removed only if it was not there before', () => {
      const cases: { name: string; style: string | null; meanwhile?: string; expected?: string }[] = [
        { name: 'no style attribute', style: null },
        { name: 'empty style attribute', style: '' },
        { name: 'style without min-height', style: 'color: red;' },
        { name: 'inline min-height', style: 'min-height: 10px; color: red;' },
        // Other code's style changes survive destroy().
        { name: 'no style attribute, color set meanwhile', style: null, meanwhile: 'blue', expected: 'color: blue;' },
      ];
      for (const { name, style, meanwhile, expected = style } of cases) {
        const line = createLine('interfaces');
        if (style !== null) line.setAttribute('style', style);
        const measure = fakeMeasure({ interfaces: 40, APIs: 81 });
        const instance = wordRotate(line, { words: ['interfaces', 'APIs'], deps: { measureHeight: measure.measureHeight } });
        expect(line.style.minHeight, name).toBe('81px');
        if (meanwhile) line.style.color = meanwhile;

        instance.destroy();
        expect(line.getAttribute('style'), name).toBe(expected);
      }
    });

    it('S-word-rotate: a width change measures again, without the current reservation, and reserves the new tallest height', () => {
      const line = createLine('interfaces');
      let heights: Record<string, number> = { interfaces: 40, 'productos web completos': 81, APIs: 40 };
      const calls: string[] = [];
      let onWidthChange: (() => void) | undefined;
      const stopResize = vi.fn();
      const instance = wordRotate(line, {
        words: ['interfaces', 'productos web completos', 'APIs'],
        deps: {
          measureHeight: (el) => {
            calls.push(el.style.minHeight);
            return heights[wordOf(el)];
          },
          onResize: (_el, cb) => {
            onWidthChange = cb;
            return stopResize;
          },
        },
      });
      expect(line.style.minHeight).toBe('81px');

      // Wider: the long word fits on one line now, so the reservation shrinks.
      heights = { interfaces: 40, 'productos web completos': 40, APIs: 40 };
      calls.length = 0;
      onWidthChange!();
      expect(calls).toEqual(['', '', '']);
      expect(line.style.minHeight).toBe('40px');
      expect(wordOf(line)).toBe('interfaces');

      instance.destroy();
      expect(stopResize).toHaveBeenCalledOnce();
    });

    it('S-word-rotate: when the fonts finish loading it measures again; after destroy() they change nothing', async () => {
      for (const destroyFirst of [false, true]) {
        const line = createLine('interfaces');
        let heights: Record<string, number> = { interfaces: 40, APIs: 40 };
        let fontsLoaded!: () => void;
        const instance = wordRotate(line, {
          words: ['interfaces', 'APIs'],
          deps: {
            measureHeight: (el) => heights[wordOf(el)],
            fontsReady: () => new Promise<void>((resolve) => (fontsLoaded = resolve)),
          },
        });
        expect(line.style.minHeight).toBe('40px');

        // The final font makes "APIs" take two lines.
        heights = { interfaces: 40, APIs: 81 };
        if (destroyFirst) instance.destroy();
        fontsLoaded();
        await Promise.resolve();
        await Promise.resolve();
        expect(line.style.minHeight, `destroy first: ${destroyFirst}`).toBe(destroyFirst ? '' : '81px');
      }
    });

    it('NOTES: reserved height: rounded up to the next 0.01 px, so CSSOM precision never makes it fall short of the tallest line', () => {
      const cases = [
        { tallest: 80.828125, expected: '80.83px' },
        // Rounding to the nearest would give 80.81, short of the tallest line.
        { tallest: 80.8125, expected: '80.82px' },
        { tallest: 1080.828125, expected: '1080.83px' },
        { tallest: 81, expected: '81px' },
      ];
      for (const { tallest, expected } of cases) {
        const line = createLine('interfaces');
        const measure = fakeMeasure({ interfaces: 40, APIs: tallest });
        wordRotate(line, { words: ['interfaces', 'APIs'], deps: { measureHeight: measure.measureHeight } });
        expect(line.style.minHeight, String(tallest)).toBe(expected);
        expect(parseFloat(line.style.minHeight), String(tallest)).toBeGreaterThanOrEqual(tallest);
      }
    });

    it('NOTES: fonts failing: if waiting for the fonts fails, the first reservation stays and the error is ignored', async () => {
      // Node reports unhandled rejections on `process`; a minimal local type, no @types/node.
      type UnhandledListener = (reason: unknown) => void;
      const nodeProcess = (globalThis as unknown as {
        process: { on(event: 'unhandledRejection', cb: UnhandledListener): void; off(event: 'unhandledRejection', cb: UnhandledListener): void };
      }).process;
      const unhandled = vi.fn<UnhandledListener>();
      nodeProcess.on('unhandledRejection', unhandled);
      // Node reports them after a macrotask: real timers here, not the fake ones.
      vi.useRealTimers();
      try {
        const line = createLine('interfaces');
        const measure = fakeMeasure({ interfaces: 40, APIs: 81 });
        wordRotate(line, {
          words: ['interfaces', 'APIs'],
          deps: { measureHeight: measure.measureHeight, fontsReady: () => Promise.reject(new Error('fonts failed')) },
        });
        await new Promise((resolve) => setTimeout(resolve, 0));
        await new Promise((resolve) => setTimeout(resolve, 0));

        expect(unhandled).not.toHaveBeenCalled();
        expect(line.style.minHeight).toBe('81px');
        expect(measure.calls).toHaveLength(2);
      } finally {
        nodeProcess.off('unhandledRejection', unhandled);
      }
    });
  });
});
