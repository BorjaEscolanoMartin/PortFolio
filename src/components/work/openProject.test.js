import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ui } from '../../i18n/ui';
import { codeTrail } from '../../effects/code-trail/code-trail';
import { scrollTour } from '../../effects/scroll-tour/scroll-tour';
import { prefersNoHover } from '../../lib/prefers-no-hover';
import { startWorkEffects } from './workEffects';

// How the journey moves what is new in the open project: its typed line, its log and its trail.
let tour;
let trails;
vi.mock('../../effects/constellation/constellation', () => ({
  constellation: vi.fn(() => ({ select: vi.fn(), clear: vi.fn(), pause: vi.fn(), resume: vi.fn(), destroy: vi.fn() })),
}));
vi.mock('../../effects/scroll-tour/scroll-tour', () => ({ scrollTour: vi.fn() }));
vi.mock('./stopWindow', () => ({ stopWindow: vi.fn(() => ({ show: vi.fn(), prepare: vi.fn(), destroy: vi.fn() })) }));
vi.mock('./cardCaptures', () => ({ cardCaptures: vi.fn(() => ({ pause: vi.fn(), destroy: vi.fn() })) }));
vi.mock('../../effects/block-reveal/block-reveal', () => ({
  blockReveal: vi.fn(() => ({ play: vi.fn(), destroy: vi.fn(), isRevealed: () => false })),
}));
vi.mock('../../effects/code-trail/code-trail', () => ({ codeTrail: vi.fn() }));
vi.mock('../../lib/prefers-no-hover', () => ({ prefersNoHover: vi.fn(() => false) }));

const COUNT = 6;
const LAB = 5;
const LINE = 'Una línea de texto.';

function start({ paused = false } = {}) {
  const root = document.createElement('div');
  const stops = Array.from({ length: COUNT }, (_, i) => `
    <article data-tour-stop data-panel="hidden">
      <div data-tour-panel><h3><span>Uno</span></h3><p data-line><span>${LINE}</span></p></div>
      <div ${i === LAB ? '' : 'data-trail=""'}><div data-code="Tuytu"><img></div></div>
      <div data-log><span data-log-status>100% · ✓ compilado</span></div>
    </article>`);
  root.innerHTML = `<div data-constellation><ol>${'<li><span data-mini></span></li>'.repeat(COUNT)}</ol></div>${stops.join('')}`;
  document.body.append(root);
  const effects = startWorkEffects(root, { paused }, ui.es.work);
  const all = [...root.querySelectorAll('[data-tour-stop]')];
  /** As the journey does: first the panel, and then its values. */
  const move = (i, panel, compile) => {
    all[i].dataset.panel = panel;
    tour.onStop(i, { lit: 1, zoom: 1, compile, passed: false });
  };
  return {
    root, effects, move,
    line: (i) => all[i].querySelector('[data-line]'),
    status: (i) => all[i].querySelector('[data-log-status]').textContent,
  };
}
const isTyping = (line) => line.querySelector('[data-cursor]') !== null;
const live = () => trails.filter((trail) => trail.destroy.mock.calls.length === 0).length;

beforeEach(() => {
  vi.useFakeTimers();
  trails = [];
  vi.mocked(prefersNoHover).mockReturnValue(false);
  vi.mocked(codeTrail).mockReset().mockImplementation(() => {
    const made = { destroy: vi.fn(), pause: vi.fn(), resume: vi.fn() };
    trails.push(made);
    return made;
  });
  vi.mocked(scrollTour).mockReset().mockImplementation((_, options) => {
    tour = options;
    options.onMode('tour');
    options.onPhase('before', null);
    return { goTo: vi.fn(), goToEnd: vi.fn(), destroy: vi.fn() };
  });
});
afterEach(() => {
  document.body.replaceChildren();
  vi.useRealTimers();
});

describe('startWorkEffects: the open project', () => {
  it('leaves the constellation almost out of sight behind it', () => {
    start();
    expect(vi.mocked(scrollTour).mock.lastCall[1].sceneOpacity).toBe(0.03);
  });

  it('types the line each time that the panel comes in, and not again while it is there', () => {
    const { line, move } = start();
    expect(isTyping(line(0))).toBe(false);
    move(0, 'shown', 0);
    expect(isTyping(line(0))).toBe(true);
    vi.advanceTimersByTime(26 * 3);
    const before = line(0).innerHTML;
    move(0, 'shown', 0.2);
    move(0, 'ready', 1);
    expect(line(0).innerHTML).toBe(before);
    move(0, 'hidden', 1);
    expect(isTyping(line(0))).toBe(false);
    move(0, 'ready', 1);
    expect(isTyping(line(0))).toBe(true);
  });

  it('says how much of it is built, and that its code is under the cursor, except in the lab', () => {
    const { move, status } = start();
    expect(status(0)).toBe('0% · compilando…');
    move(0, 'shown', 0.54);
    expect(status(0)).toBe('54% · compilando…');
    move(0, 'ready', 1);
    expect(status(0)).toBe('100% · ✓ compilado · pasa el cursor para ver el código');
    move(LAB, 'ready', 1);
    expect(status(LAB)).toBe('100% · ✓ compilado');
  });

  it('has a trail only while the panel is ready, one at most', () => {
    const { effects, move } = start();
    move(0, 'shown', 0.9);
    expect(trails).toHaveLength(0);
    move(0, 'ready', 1);
    move(0, 'ready', 1);
    expect(live()).toBe(1);
    // Back to the compilation, and then on to the next one.
    move(0, 'shown', 0.9);
    expect(live()).toBe(0);
    move(0, 'ready', 1);
    expect(live()).toBe(1);
    move(0, 'hidden', 1);
    expect(live()).toBe(0);
    move(1, 'ready', 1);
    expect(live()).toBe(1);
    effects.destroy();
    expect(live()).toBe(0);
  });

  it('has never two trails, also in a jump back, which tells of the new stop first', () => {
    const { root, move } = start();
    move(1, 'ready', 1);
    let most = 0;
    const make = vi.mocked(codeTrail).getMockImplementation();
    vi.mocked(codeTrail).mockImplementation((...args) => {
      most = Math.max(most, live() + 1);
      return make(...args);
    });
    // The journey writes every panel before it tells of any stop.
    root.querySelectorAll('[data-tour-stop]')[1].dataset.panel = 'hidden';
    move(0, 'ready', 1);
    expect(most).toBe(1);
  });

  it('with the animations paused, the line is whole and there is no trail nor its text, also from the start', () => {
    const playing = start();
    playing.move(0, 'ready', 1);
    expect([isTyping(playing.line(0)), live()]).toEqual([true, 1]);
    playing.effects.setPaused(true);
    expect([isTyping(playing.line(0)), live()]).toEqual([false, 0]);
    expect(playing.line(0).textContent).toBe(LINE);
    expect(playing.status(0)).toBe('100% · ✓ compilado');
    playing.effects.setPaused(false);
    expect(live()).toBe(1);
    expect(isTyping(playing.line(0)), 'already read').toBe(false);
    expect(playing.status(0)).toContain('pasa el cursor');
    playing.effects.destroy();
    const paused = start({ paused: true });
    paused.move(0, 'ready', 1);
    expect([isTyping(paused.line(0)), live()]).toEqual([false, 0]);
    expect(paused.status(0)).toBe('100% · ✓ compilado');
  });

  it('on a touch screen it does not speak of a cursor', () => {
    vi.mocked(prefersNoHover).mockReturnValue(true);
    const { move, status } = start();
    move(0, 'ready', 1);
    expect(status(0)).toBe('100% · ✓ compilado');
    // The trail is there all the same, for a touch.
    expect(live()).toBe(1);
  });

  it('in another language the log is said again, and the line stays as the page has written it', () => {
    const { effects, line, move, status } = start();
    move(0, 'ready', 1);
    line(0).innerHTML = '<span>One line.</span>';
    effects.refreshTexts(ui.en.work);
    expect(status(0)).toBe('100% · ✓ compiled · hover to see the code');
    expect(status(1)).toBe('0% · compiling…');
    expect(line(0).innerHTML).toBe('<span>One line.</span>');
  });

  it('leaves nothing of it in flow, nor when it is destroyed', () => {
    const written = (root) => [...root.querySelectorAll('[data-line], [data-log], [data-trail]')].map((el) => el.outerHTML);
    const { root, effects } = start();
    effects.destroy();
    const clean = written(root);
    expect(clean).toHaveLength(17);
    expect(clean.join('')).not.toContain('compilando');
    for (const leave of [() => tour.onMode('flow'), (other) => other.effects.destroy()]) {
      const other = start();
      other.move(0, 'ready', 1);
      expect(written(other.root)).not.toEqual(clean);
      leave(other);
      expect(written(other.root)).toEqual(clean);
      expect(live()).toBe(0);
    }
  });
});
