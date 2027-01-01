import { afterEach, beforeEach, describe, expect, expectTypeOf, it, vi } from 'vitest';
import { gsap } from 'gsap';
import type { Effect, PausableEffect } from '../../lib/effect';
import { constellation, type ConstellationOptions } from './constellation';

/** jsdom has no ResizeObserver (see NOTES.md): a stand-in that observes and never reports. */
class SilentResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}

/** Nor IntersectionObserver: a stand-in that observes and never reports (no entry starts). */
class SilentIntersectionObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}

beforeEach(() => {
  vi.stubGlobal('ResizeObserver', SilentResizeObserver);
  vi.stubGlobal('IntersectionObserver', SilentIntersectionObserver);
  // Nor matchMedia: no media query matches (no reduced motion, desktop), unless a test injects
  // it; its lists take change listeners, as real ones, and never fire.
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: false, media: query, addEventListener() {}, removeEventListener() {} }));
  // Nor document.fonts: these fonts never finish loading, and no loadingdone ever fires.
  Object.defineProperty(document, 'fonts', { configurable: true, value: Object.assign(new EventTarget(), { ready: new Promise(() => {}) }) });
});

afterEach(() => {
  // Some tests switch to fake timers: every test starts again with real ones.
  vi.useRealTimers();
  vi.unstubAllGlobals();
  delete (document as { fonts?: unknown }).fonts;
});

function createRoot(): HTMLElement {
  document.body.innerHTML = `
    <section data-constellation>
      <div data-galaxy="data">
        <h3 data-galaxy-title>Datos · <span data-galaxy-count>1</span></h3>
        <button type="button" data-tech="python" data-main><span data-tech-dot></span>Python</button>
      </div>
      <a href="#iris" data-project="iris" data-techs="python">Iris ML</a>
    </section>`;
  return document.querySelector<HTMLElement>('[data-constellation]')!;
}

/** Two techs and a project inside the root, and the same markup outside it. */
function createRootWithOutsiders(): HTMLElement {
  document.body.innerHTML = `
    <section data-constellation>
      <div data-galaxy="data">
        <h3 data-galaxy-title>Datos · <span data-galaxy-count>2</span></h3>
        <button type="button" data-tech="python" data-main><span data-tech-dot></span>Python</button>
        <button type="button" data-tech="excel"><span data-tech-dot></span>Excel</button>
      </div>
      <a href="#iris" data-project="iris" data-techs="python">Iris ML</a>
    </section>
    <div data-galaxy="outside">
      <h3 data-galaxy-title>Fuera · <span data-galaxy-count>1</span></h3>
      <button type="button" data-tech="sql"><span data-tech-dot></span>SQL</button>
      <button type="button" data-tech="python"><span data-tech-dot></span>Python</button>
    </div>
    <a href="#dashboards" data-project="dashboards" data-techs="python sql">Cuadros de mando</a>`;
  return document.querySelector<HTMLElement>('[data-constellation]')!;
}

/** Every galaxy, tech and project outside the root. */
const outsiders = () =>
  [...document.querySelectorAll<HTMLElement>('[data-galaxy], [data-tech], [data-project]')].filter(
    (el) => !el.closest('[data-constellation]'),
  );

describe('constellation', () => {
  it('S-constellation: the module meets the PausableEffect contract and adds select(id) and clear()', () => {
    expectTypeOf(constellation).toMatchTypeOf<PausableEffect<ConstellationOptions>>();
    expectTypeOf(constellation).toMatchTypeOf<Effect<ConstellationOptions>>();

    const instance = constellation(createRoot());

    expect(instance).toEqual({
      destroy: expect.any(Function),
      pause: expect.any(Function),
      resume: expect.any(Function),
      select: expect.any(Function),
      clear: expect.any(Function),
    });
  });

  describe('select(id)', () => {
    it('S-constellation: select(id) selects the project or the tech with that id; an unknown id changes nothing', () => {
      const root = createRoot();
      const instance = constellation(root);

      // An unknown id at rest changes nothing.
      const atRest = root.outerHTML;
      instance.select('unknown');
      expect(root.outerHTML).toBe(atRest);

      instance.select('iris');
      expect(root.getAttribute('data-selection')).toBe('project:iris');
      expect(root.querySelector('[data-project="iris"]')!.getAttribute('data-state')).toBe('selected');

      instance.select('python');
      expect(root.getAttribute('data-selection')).toBe('tech:python');
      expect(root.querySelector('[data-tech="python"]')!.getAttribute('data-state')).toBe('selected');

      // An unknown id with a selection changes nothing either.
      const selected = root.outerHTML;
      instance.select('unknown');
      expect(root.outerHTML).toBe(selected);
    });
  });

  it('S-constellation: the effect reads galaxies, techs and projects only inside its root', () => {
    const root = createRootWithOutsiders();
    const instance = constellation(root);

    // Ids that exist only outside the root select nothing.
    instance.select('dashboards');
    expect(root.hasAttribute('data-selection')).toBe(false);
    instance.select('sql');
    expect(root.hasAttribute('data-selection')).toBe(false);

    // An id that exists inside and outside counts only the element inside.
    instance.select('python');
    expect(root.getAttribute('data-selection')).toBe('tech:python');

    // Elements outside the root never get a state.
    expect(outsiders()).toHaveLength(4);
    for (const el of outsiders()) expect(el.hasAttribute('data-state')).toBe(false);
  });

  it('NOTES: select prefers the project when a tech shares its id', () => {
    document.body.innerHTML = `
      <section data-constellation>
        <div data-galaxy="ai">
          <h3 data-galaxy-title>IA · <span data-galaxy-count>2</span></h3>
          <button type="button" data-tech="yolo"><span data-tech-dot></span>YOLO</button>
          <button type="button" data-tech="opencv"><span data-tech-dot></span>OpenCV</button>
        </div>
        <a href="#yolo" data-project="yolo" data-techs="opencv">YOLO</a>
      </section>`;
    const root = document.querySelector<HTMLElement>('[data-constellation]')!;
    const instance = constellation(root);

    instance.select('yolo');

    expect(root.getAttribute('data-selection')).toBe('project:yolo');
    expect(root.querySelector('[data-project="yolo"]')!.getAttribute('data-state')).toBe('selected');
    expect(root.querySelector('[data-tech="yolo"]')!.getAttribute('data-state')).not.toBe('selected');
  });

  describe('relations', () => {
    afterEach(() => {
      vi.restoreAllMocks();
    });

    it('S-constellation: relations come from data-techs; an unknown id is ignored and warned once on the console', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      document.body.innerHTML = `
        <section data-constellation>
          <div data-galaxy="data">
            <h3 data-galaxy-title>Datos · <span data-galaxy-count>2</span></h3>
            <button type="button" data-tech="python"><span data-tech-dot></span>Python</button>
            <button type="button" data-tech="excel"><span data-tech-dot></span>Excel</button>
          </div>
          <a href="#iris" data-project="iris" data-techs="python ghost">Iris ML</a>
          <a href="#dashboards" data-project="dashboards" data-techs="excel ghost">Cuadros de mando</a>
        </section>`;
      const root = document.querySelector<HTMLElement>('[data-constellation]')!;
      const state = (selector: string) => root.querySelector(selector)!.getAttribute('data-state');
      const instance = constellation(root);

      // The unknown id, in two projects, is warned once, when the effect reads the markup.
      expect(warn).toHaveBeenCalledTimes(1);
      expect(String(warn.mock.calls[0][0])).toContain('ghost');

      instance.select('iris');
      expect(state('[data-tech="python"]')).toBe('lit');
      expect(state('[data-tech="excel"]')).not.toBe('lit');

      instance.select('python');
      expect(state('[data-project="iris"]')).toBe('lit');
      expect(state('[data-project="dashboards"]')).not.toBe('lit');

      instance.select('dashboards');
      expect(state('[data-tech="excel"]')).toBe('lit');

      // Selections add no warning.
      expect(warn).toHaveBeenCalledTimes(1);

      // Two unknown ids in different projects: one warning per id.
      warn.mockClear();
      document.body.innerHTML = `
        <section data-constellation>
          <div data-galaxy="data">
            <h3 data-galaxy-title>Datos · <span data-galaxy-count>1</span></h3>
            <button type="button" data-tech="python"><span data-tech-dot></span>Python</button>
          </div>
          <a href="#iris" data-project="iris" data-techs="python ghost">Iris ML</a>
          <a href="#yolo" data-project="yolo" data-techs="python phantom">YOLO</a>
        </section>`;
      constellation(document.querySelector<HTMLElement>('[data-constellation]')!);
      expect(warn).toHaveBeenCalledTimes(2);
      const messages = warn.mock.calls.map((call) => String(call[0]));
      expect(messages.some((message) => message.includes('ghost'))).toBe(true);
      expect(messages.some((message) => message.includes('phantom'))).toBe(true);
    });
  });

  it('S-constellation: with a project selected, each galaxy counter shows how many of its techs the project uses (digits only); after clear() and destroy(), back to the HTML number', () => {
    document.body.innerHTML = `
      <section data-constellation>
        <div data-galaxy="data">
          <h3 data-galaxy-title>Datos · <span data-galaxy-count>3</span></h3>
          <button type="button" data-tech="python"><span data-tech-dot></span>Python</button>
          <button type="button" data-tech="sql"><span data-tech-dot></span>SQL</button>
          <button type="button" data-tech="excel"><span data-tech-dot></span>Excel</button>
        </div>
        <div data-galaxy="ai">
          <h3 data-galaxy-title>IA · <span data-galaxy-count>1</span></h3>
          <button type="button" data-tech="pytorch"><span data-tech-dot></span>PyTorch</button>
        </div>
        <a href="#iris" data-project="iris" data-techs="python sql">Iris ML</a>
      </section>`;
    const root = document.querySelector<HTMLElement>('[data-constellation]')!;
    const counters = () => [...root.querySelectorAll('[data-galaxy-count]')].map((counter) => counter.textContent);
    // Reduced motion: the counters take their value at once, so the test does not depend on the count's timing.
    const instance = constellation(root, { deps: { prefersReducedMotion: () => true } });

    instance.select('iris');
    expect(counters()).toEqual(['2', '0']);

    instance.clear();
    expect(counters()).toEqual(['3', '1']);

    instance.select('iris');
    instance.destroy();
    expect(counters()).toEqual(['3', '1']);
  });

  describe('outside selection', () => {
    function createRootWithTwoTechs(): HTMLElement {
      document.body.innerHTML = `
        <section data-constellation>
          <div data-galaxy="data">
            <h3 data-galaxy-title>Datos · <span data-galaxy-count>2</span></h3>
            <button type="button" data-tech="python"><span data-tech-dot></span>Python</button>
            <button type="button" data-tech="sql"><span data-tech-dot></span>SQL</button>
          </div>
          <a href="#iris" data-project="iris" data-techs="python">Iris ML</a>
          <a href="#dashboards" data-project="dashboards" data-techs="sql">Dashboards</a>
        </section>`;
      return document.querySelector<HTMLElement>('[data-constellation]')!;
    }

    afterEach(() => {
      vi.useRealTimers();
      vi.restoreAllMocks();
    });

    it('S-constellation: clear() goes back to the pinned selection if there was one, or to rest', () => {
      const root = createRootWithTwoTechs();
      const python = root.querySelector<HTMLElement>('[data-tech="python"]')!;
      const instance = constellation(root, { deps: { prefersReducedMotion: () => true } });

      // With a pin: back to it.
      python.click();
      instance.select('dashboards');
      expect(root.getAttribute('data-selection')).toBe('project:dashboards');
      instance.clear();
      expect(root.getAttribute('data-selection')).toBe('tech:python');
      expect(python.getAttribute('data-state')).toBe('selected');
      expect(python.getAttribute('aria-pressed')).toBe('true');

      // Without one: rest.
      python.click();
      expect(python.getAttribute('aria-pressed')).toBe('false');
      instance.select('dashboards');
      instance.clear();
      expect(root.hasAttribute('data-selection')).toBe(false);
      expect(root.querySelectorAll('[data-project][data-state], [data-tech][data-state]')).toHaveLength(0);
    });

    it('S-constellation: clear() without an outside selection, twice in a row, leaves the pinned selection or rest, cancels a pending cursor timer and throws nothing', () => {
      vi.useFakeTimers();
      const root = createRootWithTwoTechs();
      const python = root.querySelector<HTMLElement>('[data-tech="python"]')!;
      const iris = root.querySelector<HTMLElement>('[data-project="iris"]')!;
      const instance = constellation(root, { deps: { prefersReducedMotion: () => true } });

      // At rest, with the cursor just entered a project (its timer pending).
      iris.dispatchEvent(new Event('pointerenter'));
      expect(() => {
        instance.clear();
        instance.clear();
      }).not.toThrow();
      vi.advanceTimersByTime(500);
      expect(root.hasAttribute('data-selection')).toBe(false);
      iris.dispatchEvent(new Event('pointerleave'));

      // With a pin, and the cursor just entered a project.
      python.click();
      iris.dispatchEvent(new Event('pointerenter'));
      expect(() => {
        instance.clear();
        instance.clear();
      }).not.toThrow();
      vi.advanceTimersByTime(500);
      expect(root.getAttribute('data-selection')).toBe('tech:python');
      expect(python.getAttribute('aria-pressed')).toBe('true');
    });

    it('S-constellation: after clear() the outside selection is over: the cursor selects again', () => {
      vi.useFakeTimers();
      const root = createRootWithTwoTechs();
      const instance = constellation(root, { deps: { prefersReducedMotion: () => true } });

      instance.select('dashboards');
      instance.clear();
      root.querySelector('[data-project="iris"]')!.dispatchEvent(new Event('pointerenter'));
      vi.advanceTimersByTime(500);

      expect(root.getAttribute('data-selection')).toBe('project:iris');
    });

    it('S-constellation: select() with an unknown id does not lock the interaction: the cursor still selects', () => {
      vi.useFakeTimers();
      const root = createRoot();
      const instance = constellation(root, { deps: { prefersReducedMotion: () => true } });

      instance.select('unknown');
      root.querySelector('[data-project="iris"]')!.dispatchEvent(new Event('pointerenter'));
      vi.advanceTimersByTime(500);

      expect(root.getAttribute('data-selection')).toBe('project:iris');
    });

    it('S-constellation: while there is an outside selection, the cursor, the focus and the clicks do not change it (nor Escape)', () => {
      vi.useFakeTimers();
      // jsdom does not track how an element got focus: here every focus counts as a keyboard one.
      const matches = Element.prototype.matches;
      vi.spyOn(Element.prototype, 'matches').mockImplementation(function (this: Element, selector: string) {
        return selector === ':focus-visible' ? true : matches.call(this, selector);
      });
      document.body.innerHTML = `
        <section data-constellation>
          <div data-galaxy="data">
            <h3 data-galaxy-title>Datos · <span data-galaxy-count>2</span></h3>
            <button type="button" data-tech="python"><span data-tech-dot></span>Python</button>
            <button type="button" data-tech="sql"><span data-tech-dot></span>SQL</button>
          </div>
          <a href="#iris" data-project="iris" data-techs="python">Iris ML</a>
          <a href="#dashboards" data-project="dashboards" data-techs="sql">Dashboards</a>
        </section>`;
      const root = document.querySelector<HTMLElement>('[data-constellation]')!;
      const python = root.querySelector<HTMLElement>('[data-tech="python"]')!;
      const sql = root.querySelector<HTMLElement>('[data-tech="sql"]')!;
      const dashboards = root.querySelector<HTMLElement>('[data-project="dashboards"]')!;
      const instance = constellation(root, { deps: { prefersReducedMotion: () => true } });
      // A pin made before the outside selection, so Escape has something to unpin.
      python.click();
      expect(python.getAttribute('aria-pressed')).toBe('true');

      instance.select('iris');
      const selection = () => root.getAttribute('data-selection');
      expect(selection()).toBe('project:iris');

      // Cursor over another project and another tech, well past the intent delay, and out again.
      for (const el of [dashboards, sql]) {
        el.dispatchEvent(new Event('pointerenter'));
        vi.advanceTimersByTime(500);
        expect(selection(), 'cursor').toBe('project:iris');
        el.dispatchEvent(new Event('pointerleave'));
        vi.advanceTimersByTime(500);
        expect(selection(), 'cursor out').toBe('project:iris');
      }
      // Keyboard focus on another piece, and out.
      dashboards.dispatchEvent(new FocusEvent('focusin'));
      vi.advanceTimersByTime(500);
      expect(selection(), 'focus').toBe('project:iris');
      dashboards.dispatchEvent(new FocusEvent('focusout'));
      vi.advanceTimersByTime(500);
      expect(selection(), 'focus out').toBe('project:iris');
      // Clicks: on another tech, and on the pinned one.
      sql.click();
      expect(selection(), 'click').toBe('project:iris');
      expect(sql.getAttribute('aria-pressed')).toBe('false');
      python.click();
      expect(selection(), 'click on the pin').toBe('project:iris');
      expect(python.getAttribute('aria-pressed')).toBe('true');
      // Escape.
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
      expect(selection(), 'Escape').toBe('project:iris');
      expect(python.getAttribute('aria-pressed')).toBe('true');
    });
  });

  describe('duration variables', () => {
    const variable = (root: HTMLElement, name: string) => root.style.getPropertyValue(name);

    it('NOTES: duration variables: the root exposes the selection durations from the options', () => {
      const root = createRoot();
      constellation(root, { selectInMs: 120, selectOutMs: 340, deps: { prefersReducedMotion: () => false } });

      expect(variable(root, '--constellation-select-in')).toBe('120ms');
      expect(variable(root, '--constellation-select-out')).toBe('340ms');
    });

    it('NOTES: duration variables: with reduced motion, they are 0ms', () => {
      const root = createRoot();
      constellation(root, { selectInMs: 120, selectOutMs: 340, deps: { prefersReducedMotion: () => true } });

      expect(variable(root, '--constellation-select-in')).toBe('0ms');
      expect(variable(root, '--constellation-select-out')).toBe('0ms');
    });
  });

  describe('lit stagger', () => {
    function createRootWithThreeTechs(): HTMLElement {
      // jsdom has no layout: every distance is 0, so the ties keep the HTML order.
      document.body.innerHTML = `
        <section data-constellation>
          <div data-galaxy="data">
            <h3 data-galaxy-title>Datos · <span data-galaxy-count>4</span></h3>
            <button type="button" data-tech="python"><span data-tech-dot></span>Python</button>
            <button type="button" data-tech="sql"><span data-tech-dot></span>SQL</button>
            <button type="button" data-tech="excel"><span data-tech-dot></span>Excel</button>
            <button type="button" data-tech="pandas"><span data-tech-dot></span>pandas</button>
          </div>
          <a href="#iris" data-project="iris" data-techs="python sql pandas">Iris ML</a>
        </section>`;
      return document.querySelector<HTMLElement>('[data-constellation]')!;
    }
    const delays = (root: HTMLElement) =>
      [...root.querySelectorAll<HTMLElement>('[data-tech]')].map((tech) => [tech.dataset.tech, tech.style.getPropertyValue('--constellation-delay')]);

    it('NOTES: lit stagger: each lit tech gets a delay variable that grows by litStaggerMs; the others get none', () => {
      const root = createRootWithThreeTechs();
      const instance = constellation(root, { litStaggerMs: 25, deps: { prefersReducedMotion: () => false } });

      instance.select('iris');

      expect(delays(root)).toEqual([
        ['python', '0ms'],
        ['sql', '25ms'],
        ['excel', ''],
        ['pandas', '50ms'],
      ]);
    });

    it('NOTES: lit stagger: with reduced motion, every delay is 0ms', () => {
      const root = createRootWithThreeTechs();
      const instance = constellation(root, { litStaggerMs: 25, deps: { prefersReducedMotion: () => true } });

      instance.select('iris');

      expect(delays(root)).toEqual([
        ['python', '0ms'],
        ['sql', '0ms'],
        ['excel', ''],
        ['pandas', '0ms'],
      ]);
    });
  });

  describe('line opacities', () => {
    function createRootWithTwoProjects(): HTMLElement {
      document.body.innerHTML = `
        <section data-constellation>
          <div data-galaxy="data">
            <h3 data-galaxy-title>Datos · <span data-galaxy-count>2</span></h3>
            <button type="button" data-tech="python"><span data-tech-dot></span>Python</button>
            <button type="button" data-tech="excel"><span data-tech-dot></span>Excel</button>
          </div>
          <a href="#iris" data-project="iris" data-techs="python">Iris ML</a>
          <a href="#dashboards" data-project="dashboards" data-techs="excel">Dashboards</a>
        </section>`;
      return document.querySelector<HTMLElement>('[data-constellation]')!;
    }
    const opacity = (el: Element) => (el as SVGElement).style.opacity;

    it('NOTES: line opacities: at start, the lines and the chains take their opacities from the options', () => {
      const root = createRootWithTwoProjects();
      constellation(root, { restLineOpacity: 0.7, chainOpacity: 0.5, deps: { prefersReducedMotion: () => false } });

      const lines = [...root.querySelectorAll('svg line')];
      expect(lines).toHaveLength(2);
      for (const line of lines) expect(opacity(line)).toBe('0.7');
      expect(opacity(root.querySelector('svg polyline')!)).toBe('0.5');
    });

    it('NOTES: line opacities: with a selection, the lit and dim lines take their opacities from the options (at once with reduced motion)', () => {
      const root = createRootWithTwoProjects();
      const instance = constellation(root, { litLineOpacity: 0.9, dimLineOpacity: 0.05, deps: { prefersReducedMotion: () => true } });

      instance.select('iris');

      expect(opacity(root.querySelector('svg line[data-line-project="iris"]')!)).toBe('0.9');
      expect(opacity(root.querySelector('svg line[data-line-project="dashboards"]')!)).toBe('0.05');
    });
  });

  it('S-constellation: the effect creates or removes no galaxies, techs or projects and changes none of their texts but the galaxy counters', () => {
    document.body.innerHTML = `
      <section data-constellation>
        <div data-galaxy="data">
          <h3 data-galaxy-title>Datos · <span data-galaxy-count>2</span> <span>de 2</span></h3>
          <button type="button" data-tech="python" data-main><span data-tech-dot></span>Python · 2</button>
          <button type="button" data-tech="excel"><span data-tech-dot></span>Excel</button>
        </div>
        <div data-galaxy="ai">
          <h3 data-galaxy-title>IA · <span data-galaxy-count>1</span> <span>de 1</span></h3>
          <button type="button" data-tech="opencv"><span data-tech-dot></span>OpenCV</button>
        </div>
        <a href="#dashboards" data-project="dashboards" data-techs="excel python">05 Cuadros de mando</a>
        <div data-project-group>
          <a href="#yolo" data-project="yolo" data-techs="python opencv">YOLO</a>
        </div>
      </section>`;
    const root = document.querySelector<HTMLElement>('[data-constellation]')!;
    const pieces = () => [...root.querySelectorAll<HTMLElement>('[data-galaxy], [data-tech], [data-project]')];
    /** Each piece's text, with the galaxy counters' digits masked: the one text the effect may change. */
    const texts = () =>
      pieces().map((el) => {
        const copy = el.cloneNode(true) as HTMLElement;
        for (const count of copy.querySelectorAll('[data-galaxy-count]')) count.textContent = '#';
        return copy.textContent;
      });
    const htmlPieces = pieces();
    const htmlTexts = texts();
    expect(htmlPieces).toHaveLength(7);

    const instance = constellation(root);
    for (const step of [() => {}, () => instance.select('dashboards'), () => instance.select('python'), () => instance.select('yolo'), () => instance.clear()]) {
      step();
      const now = pieces();
      expect(now).toHaveLength(htmlPieces.length);
      now.forEach((el, i) => expect(el).toBe(htmlPieces[i]));
      expect(texts()).toEqual(htmlTexts);
    }
  });

  describe('entry timings', () => {
    function createEntryRoot(): HTMLElement {
      document.body.innerHTML = `
        <div class="background"></div>
        <section data-constellation>
          <div data-galaxy="data">
            <h3 data-galaxy-title>Datos · <span data-galaxy-count>2</span></h3>
            <button type="button" data-tech="python"><span data-tech-dot></span><span class="name">Python</span></button>
            <button type="button" data-tech="sql"><span data-tech-dot></span><span class="name">SQL</span></button>
          </div>
          <div data-galaxy="web">
            <h3 data-galaxy-title>Web · <span data-galaxy-count>1</span></h3>
            <button type="button" data-tech="react"><span data-tech-dot></span><span class="name">React</span></button>
          </div>
          <a href="#iris" data-project="iris" data-techs="python sql">
            <span data-shot><span data-shot-mask><img alt="" /></span></span>Iris
          </a>
          <div data-project-group>
            <a href="#a" data-project="a" data-techs="react"><span data-shot><span data-shot-mask><img alt="" /></span></span></a>
            <a href="#b" data-project="b" data-techs="python"><span data-shot><span data-shot-mask><img alt="" /></span></span></a>
          </div>
        </section>`;
      return document.querySelector<HTMLElement>('[data-constellation]')!;
    }

    /** The table's times, in ms. */
    const TABLE = {
      entryBackgroundAtMs: 0,
      entryBackgroundMs: 800,
      entryTitleAtMs: 0,
      entryTitleMs: 400,
      entryGalaxyStaggerMs: 90,
      entryStarAtMs: 200,
      entryStarMs: 360,
      entryStarStaggerMs: 22,
      entryNameDelayMs: 60,
      entryNameMs: 300,
      entryChainAtMs: 700,
      entryChainMs: 600,
      entryWindowAtMs: 900,
      entryWindowMs: 500,
      entryWindowStaggerMs: 90,
      entryShotMs: 400,
      entryLineAtMs: 1300,
      entryLineMs: 600,
    };
    type Times = typeof TABLE;

    /** [start, duration] in ms of the one entry tween of each element. */
    function timesOf(els: Element[]): [number, number][] {
      return els.map((el) => {
        const tweens = gsap.getTweensOf(el).filter((tween) => tween.duration() > 0);
        expect(tweens, 'one entry tween per element').toHaveLength(1);
        return [Math.round(tweens[0].startTime() * 1000), Math.round(tweens[0].duration() * 1000)];
      });
    }

    function expectTimes(times: Times, options: ConstellationOptions) {
      const root = createEntryRoot();
      const background = document.querySelector<HTMLElement>('.background')!;
      constellation(root, {
        ...options,
        background,
        // jsdom renders nothing: the entry tests say the root is rendered and out of view.
        deps: { isRendered: () => true, isInViewport: () => false, onEnterVisible: () => () => {} },
      });
      const all = (selector: string) => [...root.querySelectorAll(selector)];
      const t = times;

      expect(timesOf([background]), 'background').toEqual([[t.entryBackgroundAtMs, t.entryBackgroundMs]]);
      expect(timesOf(all('[data-galaxy-title]')), 'titles').toEqual([
        [t.entryTitleAtMs, t.entryTitleMs],
        [t.entryTitleAtMs + t.entryGalaxyStaggerMs, t.entryTitleMs],
      ]);
      const star = (galaxy: number, index: number) => t.entryStarAtMs + galaxy * t.entryGalaxyStaggerMs + index * t.entryStarStaggerMs;
      const stars = [star(0, 0), star(0, 1), star(1, 0)];
      expect(timesOf(all('[data-tech-dot]')), 'stars').toEqual(stars.map((at) => [at, t.entryStarMs]));
      expect(timesOf(all('[data-tech] .name')), 'names').toEqual(stars.map((at) => [at + t.entryNameDelayMs, t.entryNameMs]));
      expect(timesOf(all('polyline')), 'chains').toEqual([
        [t.entryChainAtMs, t.entryChainMs],
        [t.entryChainAtMs, t.entryChainMs],
      ]);
      // Windows: the numbered window, then the group window.
      const windows = [t.entryWindowAtMs, t.entryWindowAtMs + t.entryWindowStaggerMs];
      expect(timesOf([root.querySelector('[data-project="iris"]')!, root.querySelector('[data-project-group]')!]), 'windows').toEqual(
        windows.map((at) => [at, t.entryWindowMs]),
      );
      // Each shot sweeps with its window: mask and image together.
      const shots = [windows[0], windows[1], windows[1]].map((at) => [at, t.entryShotMs]);
      expect(timesOf(all('[data-shot-mask]')), 'masks').toEqual(shots);
      expect(timesOf(all('[data-shot-mask] > img')), 'images').toEqual(shots);
      expect(timesOf(all('line')), 'lines').toEqual(all('line').map(() => [t.entryLineAtMs, t.entryLineMs]));
    }

    it('S-constellation: with the default options, the entry times are those of the "Timing y easing" table', () => {
      expectTimes(TABLE, {});
    });

    it('S-constellation: every entry time can be changed with an option', () => {
      const custom = Object.fromEntries(Object.entries(TABLE).map(([key, value], i) => [key, value + 10 * (i + 1)])) as Times;
      expectTimes(custom, custom);
    });
  });

  describe('pulse conditions', () => {
    /** An IntersectionObserver the test drives: it reports the root in or out of view. */
    class DrivenIntersectionObserver {
      static all: DrivenIntersectionObserver[] = [];
      readonly callback: IntersectionObserverCallback;
      constructor(callback: IntersectionObserverCallback) {
        this.callback = callback;
        DrivenIntersectionObserver.all.push(this);
      }
      observe() {}
      unobserve() {}
      disconnect() {}
    }
    function reportInView(inView: boolean) {
      for (const observer of DrivenIntersectionObserver.all) {
        observer.callback([{ isIntersecting: inView } as IntersectionObserverEntry], observer as unknown as IntersectionObserver);
      }
    }
    function setTab(state: 'visible' | 'hidden') {
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state });
      document.dispatchEvent(new Event('visibilitychange'));
    }

    afterEach(() => {
      DrivenIntersectionObserver.all = [];
      delete (document as { visibilityState?: unknown }).visibilityState;
    });

    it('S-constellation: the pulse runs only if not paused from outside, with no selection, the root on screen and the tab visible; each condition is kept apart', () => {
      vi.stubGlobal('IntersectionObserver', DrivenIntersectionObserver);
      document.body.innerHTML = `
        <section data-constellation>
          <div data-galaxy="data">
            <h3 data-galaxy-title>Datos · <span data-galaxy-count>1</span></h3>
            <button type="button" data-tech="python" data-main><span data-tech-dot></span><span>Python</span></button>
          </div>
          <a href="#iris" data-project="iris" data-techs="python">Iris</a>
        </section>`;
      const root = document.querySelector<HTMLElement>('[data-constellation]')!;
      const dot = root.querySelector<HTMLElement>('[data-tech-dot]')!;
      const instance = constellation(root, { deps: { isInViewport: () => true } });
      /** Running: its timeline is playing; stopped: paused, with the ring variables removed. */
      const running = () => {
        const timeline = gsap.getTweensOf(dot)[0]?.parent;
        const playing = !!timeline && !timeline.paused();
        if (!playing) expect(dot.style.getPropertyValue('--ring-opacity'), 'no ring variable while stopped').toBe('');
        return playing;
      };
      expect(running(), 'at start').toBe(true);

      const conditions: Record<string, [hold: () => void, release: () => void]> = {
        paused: [() => instance.pause(), () => instance.resume()],
        selection: [() => instance.select('iris'), () => instance.clear()],
        offscreen: [() => reportInView(false), () => reportInView(true)],
        hidden: [() => setTab('hidden'), () => setTab('visible')],
      };
      for (const [name, [hold, release]] of Object.entries(conditions)) {
        hold();
        expect(running(), `${name} alone`).toBe(false);
        release();
        expect(running(), `${name} released`).toBe(true);
        for (const [other, [holdOther, releaseOther]] of Object.entries(conditions)) {
          if (other === name) continue;
          hold();
          holdOther();
          release();
          expect(running(), `${other} still holds after ${name} is released`).toBe(false);
          releaseOther();
          expect(running(), `${name} and ${other} both released`).toBe(true);
        }
      }
    });
  });

  describe('pause() and the entry', () => {
    function createRootWithEntry() {
      document.body.innerHTML = `
        <section data-constellation>
          <div data-galaxy="data">
            <h3 data-galaxy-title>Datos · <span data-galaxy-count>1</span></h3>
            <button type="button" data-tech="python" data-main><span data-tech-dot></span><span>Python</span></button>
          </div>
          <a href="#iris" data-project="iris" data-techs="python"><span data-shot><span data-shot-mask><img alt="" /></span></span>Iris</a>
        </section>`;
      const root = document.querySelector<HTMLElement>('[data-constellation]')!;
      let start = () => {};
      const stopWaiting = vi.fn();
      const instance = constellation(root, {
        // jsdom renders nothing: the root is said to be rendered and out of view, so the entry is built.
        deps: {
          isRendered: () => true,
          isInViewport: () => false,
          onEnterVisible: (_el, cb) => {
            start = cb;
            return stopWaiting;
          },
        },
      });
      return { root, instance, start: () => start(), stopWaiting };
    }
    /** The entry's inline styles left on the pieces: none once it is in its final state. */
    const entryStyles = (root: HTMLElement) =>
      [...root.querySelectorAll<HTMLElement | SVGElement>('[data-galaxy-title], [data-tech-dot], [data-tech] > span:not([data-tech-dot]), [data-project], [data-shot-mask], img, svg line, svg polyline')]
        .filter((el) => el.style.transform || el.style.strokeDasharray || el.style.transition || (el.style.opacity && !(el instanceof SVGElement)))
        .map((el) => el.outerHTML.slice(0, 50));

    it('S-constellation: pause() during the entry takes it to its final state; the selection still works', () => {
      const { root, instance, start } = createRootWithEntry();
      start();
      expect(entryStyles(root).length, 'the entry is under way').toBeGreaterThan(0);

      instance.pause();

      expect(entryStyles(root)).toEqual([]);
      expect(root.querySelector<SVGElement>('svg line')!.style.opacity).toBe('0.15');
      instance.select('iris');
      expect(root.getAttribute('data-selection')).toBe('project:iris');
    });

    it('S-constellation: resume() restarts the pulse and does not repeat the entry', () => {
      // The root comes into view (the entry's trigger, and the viewport observer the pulse listens to).
      const observers: IntersectionObserverCallback[] = [];
      vi.stubGlobal(
        'IntersectionObserver',
        class {
          constructor(callback: IntersectionObserverCallback) {
            observers.push(callback);
          }
          observe() {}
          unobserve() {}
          disconnect() {}
        },
      );
      const { root, instance, start } = createRootWithEntry();
      for (const callback of observers) callback([{ isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver);
      start();
      const dot = root.querySelector<HTMLElement>('[data-tech-dot]')!;
      const pulsing = () => {
        const timeline = gsap.getTweensOf(dot).find((tween) => tween.vars['--ring-scale'] !== undefined)?.parent;
        return !!timeline && !timeline.paused();
      };
      expect(pulsing(), 'pulsing during the entry').toBe(true);

      instance.pause();
      expect(pulsing(), 'paused').toBe(false);
      instance.resume();

      expect(pulsing(), 'resumed').toBe(true);
      expect(entryStyles(root), 'no entry again').toEqual([]);
      start();
      expect(entryStyles(root), 'not even when the trigger fires').toEqual([]);
    });

    it('S-constellation: calling pause() or resume() several times in a row gives the same result as calling it once', () => {
      const observers: IntersectionObserverCallback[] = [];
      vi.stubGlobal(
        'IntersectionObserver',
        class {
          constructor(callback: IntersectionObserverCallback) {
            observers.push(callback);
          }
          observe() {}
          unobserve() {}
          disconnect() {}
        },
      );
      const { root, instance, start } = createRootWithEntry();
      for (const callback of observers) callback([{ isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver);
      start();
      const dot = root.querySelector<HTMLElement>('[data-tech-dot]')!;
      const timeline = () => gsap.getTweensOf(dot).find((tween) => tween.vars['--ring-scale'] !== undefined)!.parent!;

      instance.pause();
      const pausedOnce = root.outerHTML;
      instance.pause();
      instance.pause();
      expect(root.outerHTML, 'paused three times').toBe(pausedOnce);
      expect(timeline().paused()).toBe(true);

      // One resume() after several pause() calls is enough: they are not counted.
      instance.resume();
      expect(timeline().paused(), 'one resume()').toBe(false);
      // A further resume() does not restart the cycle the pulse is in.
      timeline().time(1);
      instance.resume();
      instance.resume();
      expect(timeline().paused()).toBe(false);
      expect(timeline().time(), 'resumed three times: the cycle not restarted').toBeCloseTo(1, 2);
    });

    it('NOTES: finishing the entry happens once: a second pause(), or destroy() after pause(), changes nothing the first left', () => {
      for (const second of ['pause', 'destroy'] as const) {
        const { root, instance, start } = createRootWithEntry();
        start();
        instance.pause();
        // The page changes an inline transition and opacity after the entry has finished: a second finish would overwrite them.
        const title = root.querySelector<HTMLElement>('[data-galaxy-title]')!;
        title.style.transition = 'color 1s';
        title.style.opacity = '0.5';
        const after = root.outerHTML;
        const stylesAfter = entryStyles(root);

        instance[second]();

        expect(title.style.transition, `${second}: the page's transition kept`).toBe('color 1s');
        expect(title.style.opacity, `${second}: the page's opacity kept`).toBe('0.5');
        if (second === 'pause') expect(root.outerHTML, 'pause twice: the same state').toBe(after);
        expect(entryStyles(root), `${second}: no entry style back`).toEqual(stylesAfter);
      }
    });

    it('NOTES: pause() before the entry: final state, it stops waiting, and no entry follows (not even after resume())', () => {
      const { root, instance, start, stopWaiting } = createRootWithEntry();
      expect(entryStyles(root).length, 'hidden, waiting for the entry').toBeGreaterThan(0);

      instance.pause();
      expect(entryStyles(root)).toEqual([]);
      expect(stopWaiting).toHaveBeenCalled();

      instance.resume();
      start();
      expect(entryStyles(root)).toEqual([]);
    });
  });

  describe('destroy()', () => {
    /** Every way into the effect, as the page gives it: one pinned star, a project, page styles. */
    function createDestroyRoot(rootStyle = ' style="--page: 1;"') {
      // jsdom does not track how an element got focus: here every focus counts as a keyboard one.
      const matches = Element.prototype.matches;
      vi.spyOn(Element.prototype, 'matches').mockImplementation(function (this: Element, selector: string) {
        return selector === ':focus-visible' ? true : matches.call(this, selector);
      });
      // Inline styles written as the browser serializes them once changed (trailing semicolon).
      document.body.innerHTML = `
        <section data-constellation${rootStyle}>
          <div data-galaxy="data">
            <h3 data-galaxy-title>Datos · <span data-galaxy-count>2</span></h3>
            <button type="button" data-tech="python" data-main style="color: red;"><span data-tech-dot></span><span>Python</span></button>
            <button type="button" data-tech="sql" aria-pressed="true"><span data-tech-dot></span><span>SQL</span></button>
          </div>
          <div data-project-group><a href="#iris" data-project="iris" data-techs="python"><span data-shot><span data-shot-mask><img alt="" /></span></span>Iris</a></div>
        </section>`;
      const root = document.querySelector<HTMLElement>('[data-constellation]')!;
      const original = root.outerHTML;
      const python = root.querySelector<HTMLElement>('[data-tech="python"]')!;
      const project = root.querySelector<HTMLElement>('[data-project]')!;
      const instance = constellation(root, { deps: { isInViewport: () => true } });
      return { root, original, python, project, instance };
    }

    it('S-constellation: destroy() stops everything, removes the SVG layer and the attributes and styles the effect set, puts aria-pressed back to its HTML value and keeps what other code set', () => {
      const { root, original, python, project, instance } = createDestroyRoot();
      // Pinned, then a project from outside on top: every kind of state the effect writes.
      python.click();
      instance.select('iris');
      // Other code changes the page meanwhile: kept.
      project.setAttribute('data-mine', 'yes');
      project.style.outline = '1px solid';
      const expected = original.replace('data-techs="python">', 'data-techs="python" data-mine="yes" style="outline: 1px solid;">');

      instance.destroy();

      expect(root.outerHTML).toBe(expected);
      expect(gsap.getTweensOf(root.querySelectorAll('*')), 'no tween left').toEqual([]);
      // Stopped: nothing reacts any more.
      python.click();
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
      instance.select('iris');
      instance.clear();
      expect(root.outerHTML, 'nothing reacts after destroy()').toBe(expected);
    });

    it('S-constellation: destroy(): afterwards, the cursor over a project and the keyboard focus on one change nothing', () => {
      vi.useFakeTimers();
      const { root, original, project, instance } = createDestroyRoot();
      instance.destroy();

      project.dispatchEvent(new Event('pointerenter'));
      project.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
      vi.advanceTimersByTime(200);

      expect(root.outerHTML).toBe(original);
    });

    it('S-constellation: destroy(): a cursor that entered a project 40 ms before does not select it afterwards', () => {
      vi.useFakeTimers();
      const { root, original, project, instance } = createDestroyRoot();
      project.dispatchEvent(new Event('pointerenter'));
      vi.advanceTimersByTime(40);

      instance.destroy();
      vi.advanceTimersByTime(500);

      expect(root.outerHTML).toBe(original);
    });

    it('S-constellation: destroy(): a size change of the root or fonts loading afterwards neither bring the layer back nor write anything', () => {
      // A ResizeObserver that reports, as long as it is connected (as a real one).
      const observers = new Set<{ callback: ResizeObserverCallback }>();
      vi.stubGlobal(
        'ResizeObserver',
        class {
          callback: ResizeObserverCallback;
          constructor(callback: ResizeObserverCallback) {
            this.callback = callback;
          }
          observe() {
            observers.add(this);
          }
          unobserve() {}
          disconnect() {
            observers.delete(this);
          }
        },
      );
      const resize = (width: number) => {
        for (const observer of [...observers]) {
          observer.callback([{ borderBoxSize: [{ inlineSize: width, blockSize: 300 }] } as unknown as ResizeObserverEntry], observer as unknown as ResizeObserver);
        }
      };
      const { root, original, instance } = createDestroyRoot();
      resize(800);
      instance.destroy();
      const writes = vi.spyOn(Element.prototype, 'setAttribute');

      resize(600);
      document.fonts.dispatchEvent(new Event('loadingdone'));

      expect(root.outerHTML).toBe(original);
      expect(writes, 'no attribute written, not even on the removed layer').not.toHaveBeenCalled();
    });

    it('S-constellation: destroy(): the pulse does not start again, not even when destroy() releases the selection that held it', () => {
      const { root, python, instance } = createDestroyRoot();
      python.click();
      const dot = python.querySelector('[data-tech-dot]')!;

      instance.destroy();
      document.dispatchEvent(new Event('visibilitychange'));

      expect(gsap.getTweensOf(dot), 'no pulse tween alive').toEqual([]);
      expect(root.querySelector<HTMLElement>('[data-tech-dot]')!.style.getPropertyValue('--ring-scale')).toBe('');
    });

    it('NOTES: destroy() leaves no empty style attribute on a root that had none', () => {
      const { root, original, instance } = createDestroyRoot('');

      instance.destroy();

      expect(root.outerHTML).toBe(original);
    });
  });

  describe('accessibility attributes', () => {
    it('S-constellation: during the entry, the selection, the pause and after destroy(), no aria-* attribute (but the techs\' aria-pressed) nor role changes from the HTML', () => {
      vi.useFakeTimers();
      const matches = Element.prototype.matches;
      vi.spyOn(Element.prototype, 'matches').mockImplementation(function (this: Element, selector: string) {
        return selector === ':focus-visible' ? true : matches.call(this, selector);
      });
      document.body.innerHTML = `
        <section data-constellation aria-labelledby="title" role="region">
          <h2 id="title">Stack</h2>
          <div data-galaxy="data" role="group" aria-label="Datos">
            <h3 data-galaxy-title>Datos · <span data-galaxy-count aria-hidden="true">2</span></h3>
            <button type="button" data-tech="python" data-main aria-describedby="d-python"><span data-tech-dot aria-hidden="true"></span><span>Python</span></button>
            <button type="button" data-tech="sql" aria-pressed="true"><span data-tech-dot></span><span>SQL</span></button>
          </div>
          <div data-project-group role="list"><a href="#iris" data-project="iris" data-techs="python" aria-describedby="d-iris" role="listitem"><span data-shot><span data-shot-mask><img alt="" /></span></span>Iris</a></div>
          <p id="d-python" hidden>Python: Iris</p><p id="d-iris" hidden>Iris: Python</p>
        </section>`;
      const root = document.querySelector<HTMLElement>('[data-constellation]')!;
      const htmlElements = [root, ...root.querySelectorAll('*')];
      /** Every aria-* (but a tech's aria-pressed) and role, of the HTML's elements and of any the effect adds outside its decorative layer. */
      const accessibility = () => {
        const layer = root.querySelector(':scope > svg');
        const added = [...root.querySelectorAll('*')].filter((el) => !htmlElements.includes(el) && !(layer && (el === layer || layer.contains(el))));
        return [...htmlElements, ...added].map((el) =>
          [...el.attributes]
            .filter((a) => (a.name.startsWith('aria-') && !(a.name === 'aria-pressed' && el.hasAttribute('data-tech'))) || a.name === 'role')
            .map((a) => `${a.name}=${a.value}`)
            .join(' '),
        );
      };
      const original = accessibility();
      let start = () => {};
      const instance = constellation(root, {
        deps: { isRendered: () => true, isInViewport: () => false, onEnterVisible: (_el, cb) => ((start = cb), () => {}) },
      });
      const python = root.querySelector<HTMLElement>('[data-tech="python"]')!;
      const project = root.querySelector<HTMLElement>('[data-project]')!;
      const steps: [string, () => void][] = [
        ['init, waiting for the entry', () => {}],
        ['during the entry', () => start()],
        ['cursor over a project', () => (project.dispatchEvent(new Event('pointerenter')), vi.advanceTimersByTime(500))],
        ['cursor out', () => (project.dispatchEvent(new Event('pointerleave')), vi.advanceTimersByTime(500))],
        ['keyboard focus', () => (python.dispatchEvent(new FocusEvent('focusin', { bubbles: true })), vi.advanceTimersByTime(500))],
        ['pinned', () => python.click()],
        ['selection from outside', () => instance.select('iris')],
        ['clear()', () => instance.clear()],
        ['pause()', () => instance.pause()],
        ['resume()', () => instance.resume()],
        ['Escape', () => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))],
        ['destroy()', () => instance.destroy()],
      ];
      for (const [step, act] of steps) {
        act();
        expect(accessibility(), step).toEqual(original);
      }
    });
  });

  describe('reduced motion', () => {
    it('S-constellation: with reduced motion, pause() and resume() change nothing', () => {
      document.body.innerHTML = `
        <section data-constellation>
          <div data-galaxy="data">
            <h3 data-galaxy-title>Datos · <span data-galaxy-count>1</span></h3>
            <button type="button" data-tech="python" data-main><span data-tech-dot></span><span>Python</span></button>
          </div>
          <a href="#iris" data-project="iris" data-techs="python"><span data-shot><span data-shot-mask><img alt="" /></span></span>Iris</a>
        </section>`;
      const root = document.querySelector<HTMLElement>('[data-constellation]')!;
      // Rendered, on screen and visible: only reduced motion keeps the entry and the pulse away.
      const instance = constellation(root, { deps: { prefersReducedMotion: () => true, isRendered: () => true, isInViewport: () => true } });
      const dot = root.querySelector('[data-tech-dot]')!;
      const html = root.outerHTML;

      for (const [step, act] of [
        ['pause()', () => instance.pause()],
        ['resume()', () => instance.resume()],
        ['pause() again', () => instance.pause()],
        ['resume() again', () => instance.resume()],
      ] as const) {
        act();
        expect(root.outerHTML, step).toBe(html);
        const pulse = gsap.getTweensOf(dot).find((tween) => tween.vars['--ring-scale'] !== undefined)?.parent;
        expect(!!pulse && !pulse.paused(), `${step}: no pulse running`).toBe(false);
      }
    });
  });

  describe('reduced motion counters', () => {
    it('S-constellation: with reduced motion, the galaxy counters go to their value at once, without counting', async () => {
      document.body.innerHTML = `
        <section data-constellation>
          <div data-galaxy="data">
            <h3 data-galaxy-title>Datos · <span data-galaxy-count>3</span></h3>
            <button type="button" data-tech="python"><span data-tech-dot></span>Python</button>
            <button type="button" data-tech="sql"><span data-tech-dot></span>SQL</button>
            <button type="button" data-tech="pandas"><span data-tech-dot></span>Pandas</button>
          </div>
          <a href="#iris" data-project="iris" data-techs="python sql pandas">Iris</a>
        </section>`;
      const root = document.querySelector<HTMLElement>('[data-constellation]')!;
      const counter = root.querySelector('[data-galaxy-count]')!;
      const instance = constellation(root, { deps: { prefersReducedMotion: () => true } });
      const seen = new Set<string>();
      new MutationObserver(() => seen.add(counter.textContent!)).observe(counter, { childList: true, characterData: true, subtree: true });

      instance.select('iris');
      expect(counter.textContent, 'at once').toBe('3');
      // Some frames later, still no other value was ever shown.
      await new Promise((resolve) => setTimeout(resolve, 300));
      expect([...seen]).toEqual(['3']);
    });
  });

  describe('mobile entry', () => {
    it('NOTES: mobile entry: the fade lasts entryMobileFadeMs', () => {
      vi.stubGlobal('matchMedia', (query: string) => ({ matches: query === '(max-width: 859px)', media: query, addEventListener() {}, removeEventListener() {} }));
      document.body.innerHTML = `
        <section data-constellation>
          <div data-galaxy="data">
            <h3 data-galaxy-title>Datos · <span data-galaxy-count>1</span></h3>
            <button type="button" data-tech="python"><span data-tech-dot></span>Python</button>
          </div>
          <a href="#iris" data-project="iris" data-techs="python">Iris</a>
        </section>`;
      const root = document.querySelector<HTMLElement>('[data-constellation]')!;
      constellation(root, {
        entryMobileFadeMs: 650,
        // jsdom renders nothing: the root is said to be rendered and out of view, so the entry is built.
        deps: { isRendered: () => true, isInViewport: () => false, onEnterVisible: () => () => {} },
      });
      const galaxy = root.querySelector('[data-galaxy]')!;
      const project = root.querySelector('[data-project]')!;
      const fade = (el: Element) => gsap.getTweensOf(el)[0];

      expect(fade(galaxy).duration()).toBeCloseTo(0.65, 3);
      expect(fade(project).duration()).toBeCloseTo(0.65, 3);
      expect(fade(galaxy).parent!.duration(), 'the whole entry is the fade').toBeCloseTo(0.65, 3);
    });
  });

  describe('mobile taps', () => {
    it('NOTES: mobile: the tapped selection ends with another tap, a tap outside (unless already handled), Escape or clear(), back to the pinned tech or to rest', () => {
      // Mobile mode: the default mobile query matches.
      vi.stubGlobal('matchMedia', (query: string) => ({ matches: query === '(max-width: 859px)', media: query, addEventListener() {}, removeEventListener() {} }));
      document.body.innerHTML = `
        <p id="outside">Text</p>
        <section data-constellation>
          <div data-galaxy="data">
            <h3 data-galaxy-title>Datos · <span data-galaxy-count>2</span></h3>
            <button type="button" data-tech="python"><span data-tech-dot></span>Python</button>
            <button type="button" data-tech="sql"><span data-tech-dot></span>SQL</button>
          </div>
          <a href="#iris" data-project="iris" data-techs="python">Iris</a>
          <a href="#pets" data-project="pets" data-techs="sql">Pets</a>
        </section>`;
      const root = document.querySelector<HTMLElement>('[data-constellation]')!;
      const instance = constellation(root);
      const tap = (el: Element) => {
        const event = new MouseEvent('click', { bubbles: true, cancelable: true });
        el.dispatchEvent(event);
        return event;
      };
      const iris = root.querySelector('[data-project="iris"]')!;
      const selection = () => root.getAttribute('data-selection');

      expect(tap(iris).defaultPrevented, 'the first tap does not navigate').toBe(true);
      expect(selection()).toBe('project:iris');
      expect(tap(iris).defaultPrevented, 'the second tap follows the link').toBe(false);

      tap(root.querySelector('[data-project="pets"]')!);
      expect(selection(), 'another project').toBe('project:pets');
      tap(root.querySelector('[data-tech="sql"]')!);
      expect(selection(), 'a tech: pinned').toBe('tech:sql');

      tap(iris);
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
      expect(selection(), 'Escape: back to the pinned tech').toBe('tech:sql');
      expect(root.querySelector('[data-tech="sql"]')!.getAttribute('aria-pressed'), 'still pinned').toBe('true');

      tap(iris);
      instance.clear();
      expect(selection(), 'clear(): back to the pinned tech').toBe('tech:sql');
      expect(tap(iris).defaultPrevented, 'after clear(), a tap selects again').toBe(true);

      const handled = new MouseEvent('click', { bubbles: true, cancelable: true });
      handled.preventDefault();
      document.getElementById('outside')!.dispatchEvent(handled);
      expect(selection(), 'a tap outside another component handled').toBe('project:iris');
      tap(document.getElementById('outside')!);
      expect(selection(), 'a tap outside: back to the pinned tech').toBe('tech:sql');

      tap(root.querySelector('[data-tech="sql"]')!);
      tap(iris);
      tap(document.getElementById('outside')!);
      expect(selection(), 'nothing pinned: back to rest').toBeNull();
    });
  });
});
