import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ui } from '../../i18n/ui';
import { workStops } from '../../data/work';
import { startWorkEffects } from './workEffects';

// How the chapter wires its journey. Each effect is replaced by a recorder; e2e/tour.spec.js sees
// them together in the page.
const order = [];
let stars;
let tour;
let windows;
let titles;
vi.mock('../../effects/constellation/constellation', () => ({
  constellation: vi.fn(() => {
    stars = { select: vi.fn(), clear: vi.fn(), pause: vi.fn(), resume: vi.fn(), destroy: vi.fn(() => order.push('stars')) };
    order.push('new stars');
    return stars;
  }),
}));
vi.mock('../../effects/scroll-tour/scroll-tour', () => ({
  scrollTour: vi.fn((root, options) => {
    tour = { root, options, goTo: vi.fn(), goToEnd: vi.fn(), destroy: vi.fn(() => order.push('tour')) };
    order.push('new tour');
    options.onMode(mode);
    if (mode === 'tour') options.onPhase('before', null);
    return tour;
  }),
}));
vi.mock('./stopWindow', () => ({
  stopWindow: vi.fn((stop, small) => {
    const made = { stop, small, live: true, show: vi.fn(), prepare: vi.fn(), destroy: vi.fn() };
    made.destroy.mockImplementation(() => {
      if (made.live) order.push('window');
      made.live = false;
    });
    windows.push(made);
    return made;
  }),
}));
vi.mock('../../effects/block-reveal/block-reveal', () => ({
  blockReveal: vi.fn((el, options) => {
    const made = { el, options, play: vi.fn(), destroy: vi.fn(), isRevealed: () => false };
    titles.push(made);
    return made;
  }),
}));

let cards;
vi.mock('./cardCaptures', () => ({
  cardCaptures: vi.fn((stops) => {
    const made = { stops, pause: vi.fn(), destroy: vi.fn() };
    cards.push(made);
    return made;
  }),
}));

let mode;
const NAMES = ['TuyTu Tech', 'DataInsight AI', 'Chatbot RAG', 'Pets', 'Cuadros de mando', 'Laboratorio'];
const KINDS = {
  es: ['Web de una startup', 'Datos e informes con IA', 'IA sobre documentos', 'Aplicación full-stack', 'Power BI y Tableau', 'Cuatro experimentos'],
  en: ['Startup website', 'AI-powered data reports', 'AI for your documents', 'Full-stack app', 'Power BI & Tableau', 'Four experiments'],
};
const VALUES = { lit: 0, zoom: 0, compile: 0, passed: false };

function start({ paused = false, lang = 'es' } = {}) {
  const texts = ui[lang].work;
  const root = document.createElement('div');
  root.innerHTML = `
    <div data-bar>
      <p class="bar-home"><svg><path /><path /></svg></p>
      <p><span data-where></span></p>
      <nav data-net>${NAMES.map((name, i) => `<p><button data-tour-go="${i}" data-kind="${KINDS[lang][i]}"><i class="bar-star"></i><span class="bar-number"></span><span class="sr-only"> ${name}</span></button></p>`).join('')}</nav>
      <div class="bar-controls"></div>
    </div>
    <div data-tour-scene><p data-word></p><div data-constellation>
      <ol>${NAMES.map(() => '<li><span data-mini></span></li>').join('')}</ol>
    </div></div>
    ${NAMES.map((name, i) => `<article data-tour-stop><div data-tour-panel><p data-stop-number>${workStops[i].number}</p><h3><span>${name}</span></h3><a href="#">Demo</a></div></article>`).join('')}`;
  document.body.append(root);
  const effects = startWorkEffects(root, { paused }, texts);
  expect(tour, 'the journey has been made').toBeDefined();
  return { root, effects, where: () => root.querySelector('[data-where]').lastElementChild?.textContent };
}

beforeEach(() => {
  vi.useFakeTimers();
  mode = 'tour';
  order.length = 0;
  stars = undefined;
  tour = undefined;
  windows = [];
  titles = [];
  cards = [];
});
afterEach(() => {
  document.body.replaceChildren();
  vi.useRealTimers();
});

describe('startWorkEffects: the journey', () => {
  it('starts after the constellation, with a window per stop that comes out of its small one', () => {
    const { root } = start();
    expect(order).toEqual(['new stars', 'new tour']);
    expect(tour.root).toBe(root);
    expect(windows.map(({ stop }) => stop)).toEqual([...root.querySelectorAll('[data-tour-stop]')]);
    expect(windows.map(({ small }) => small)).toEqual([...root.querySelectorAll('[data-mini]')]);
  });

  it('moves the window of each stop, and marks in the row the ones that have been seen', () => {
    const { root } = start();
    const values = { ...VALUES, lit: 1, zoom: 0.5 };
    tour.options.onStop(1, values);
    expect(windows[1].show).toHaveBeenLastCalledWith(values);
    const items = [...root.querySelectorAll('li')];
    tour.options.onStop(1, { ...values, passed: true });
    expect(items.map((item) => item.hasAttribute('data-passed'))).toEqual([false, true, false, false, false, false]);
    tour.options.onStop(1, values);
    expect(items[1]).not.toHaveAttribute('data-passed');
  });

  it('lights the project of the stop, and then the technology that it shares with the next one', () => {
    start();
    tour.options.onPhase('lit', 0);
    expect(stars.select).toHaveBeenLastCalledWith('tuytu-tech');
    tour.options.onPhase('zoom', 0);
    expect(stars.select).toHaveBeenCalledTimes(1);
    tour.options.onPhase('next', 0);
    expect(stars.select).toHaveBeenLastCalledWith('typescript');
    // Pets and the dashboards share none.
    tour.options.onPhase('next', 3);
    expect(stars.select).toHaveBeenLastCalledWith('pets');
    tour.options.onPhase('after', null);
    expect(stars.clear).toHaveBeenCalledTimes(1);
  });

  it('lights the projects of the lab by turns, and the last one stays', () => {
    start();
    tour.options.onPhase('lit', 5);
    for (const lit of [0, 0.3, 0.55, 0.8, 1]) tour.options.onStop(5, { ...VALUES, lit });
    expect(stars.select.mock.calls.flat()).toEqual(['yolo', 'email-automation', 'domotica-llm', 'iris-ml']);
  });

  it.each([
    ['es', ['Stack y proyectos mi stack principal', '01 TuyTu Tech Web de una startup', '02 DataInsight AI comparten TypeScript', '05 Cuadros de mando Power BI y Tableau', 'Recorrido completo mi stack principal']],
    ['en', ['Stack and projects my main stack', '01 TuyTu Tech Startup website', '02 DataInsight AI both use TypeScript', '05 Cuadros de mando Power BI & Tableau', 'Tour complete my main stack']],
  ])('says in the bar where the journey is (%s)', (lang, said) => {
    // The names are the ones of the page; the test's are in Spanish.
    const { where } = start({ lang });
    const heard = [where()];
    for (const [phase, stop] of [['lit', 0], ['next', 0], ['next', 3], ['after', null]]) {
      tour.options.onPhase(phase, stop);
      heard.push(where());
    }
    expect(heard).toEqual(said);
  });

  it('ends the entry of the constellation at the first stop, once', () => {
    start();
    tour.options.onPhase('lit', 0);
    expect(stars.pause).toHaveBeenCalledTimes(1);
    expect(stars.resume).toHaveBeenCalledTimes(1);
    tour.options.onPhase('lit', 1);
    expect(stars.pause).toHaveBeenCalledTimes(1);
  });

  it('does not start the constellation again if the animations are paused', () => {
    start({ paused: true });
    tour.options.onPhase('lit', 0);
    expect(stars.resume).not.toHaveBeenCalled();
  });

  it('uncovers the title of a stop the first time that its panel is seen', () => {
    const { root } = start();
    expect(titles.map(({ el }) => el)).toEqual([...root.querySelectorAll('h3')]);
    expect(titles.every(({ options }) => options.trigger === 'manual')).toBe(true);
    const [stop] = root.querySelectorAll('[data-tour-stop]');
    stop.dataset.panel = 'hidden';
    tour.options.onStop(0, VALUES);
    expect(titles[0].play).not.toHaveBeenCalled();
    stop.dataset.panel = 'shown';
    tour.options.onStop(0, VALUES);
    tour.options.onStop(0, VALUES);
    expect(titles[0].play).toHaveBeenCalledTimes(1);
  });

  it('leaves nothing of the journey in flow, and does not cover again a title already seen', () => {
    const { root } = start();
    root.querySelector('[data-tour-stop]').dataset.panel = 'shown';
    tour.options.onPhase('lit', 0);
    tour.options.onStop(0, { ...VALUES, passed: true });
    tour.options.onMode('flow');
    expect(windows.every(({ live }) => !live)).toBe(true);
    for (const title of titles) expect(title.destroy).toHaveBeenCalledTimes(1);
    expect(root.querySelectorAll('[data-passed]')).toHaveLength(0);
    expect(stars.clear).toHaveBeenCalledTimes(1);
    tour.options.onMode('tour');
    expect(windows.filter(({ live }) => live)).toHaveLength(6);
    expect(titles.slice(6).map(({ el }) => el)).toEqual([...root.querySelectorAll('h3')].slice(1));
  });

  it('with the focus already in a panel, takes the page to its stop', () => {
    mode = 'tour';
    const outside = start();
    expect(tour.goTo).not.toHaveBeenCalled();
    outside.effects.destroy();
    outside.root.querySelectorAll('a')[2].focus();
    startWorkEffects(outside.root, { paused: false }, ui.es.work);
    expect(tour.goTo).toHaveBeenCalledExactlyOnceWith(2);
  });

  it('destroys the journey, its windows and the constellation, in that order, and then does nothing', () => {
    const { root, effects } = start();
    order.length = 0;
    effects.destroy();
    effects.destroy();
    expect(order).toEqual(['tour', ...Array(6).fill('window'), 'stars']);
    for (const title of titles) expect(title.destroy).toHaveBeenCalled();
    expect(root.querySelector('[data-where]')).toBeEmptyDOMElement();
    window.dispatchEvent(new Event('scroll'));
    vi.advanceTimersByTime(5000);
    expect(windows.every(({ prepare }) => prepare.mock.calls.length === 0)).toBe(true);
  });
});

describe('startWorkEffects: the captures in flow', () => {
  it('compile on their own, and only out of the journey', () => {
    const { root, effects } = start();
    expect(cards).toHaveLength(0);
    tour.options.onMode('flow');
    expect(cards.map(({ stops }) => stops)).toEqual([[...root.querySelectorAll('[data-tour-stop]')]]);
    tour.options.onMode('tour');
    expect(cards[0].destroy).toHaveBeenCalledTimes(1);
    tour.options.onMode('flow');
    effects.destroy();
    expect(cards).toHaveLength(2);
    expect(cards[1].destroy).toHaveBeenCalledTimes(1);
  });

  it('are left compiled by the pause, before or after', () => {
    mode = 'flow';
    const { effects } = start();
    expect(cards).toHaveLength(1);
    expect(cards[0].pause).not.toHaveBeenCalled();
    effects.setPaused(true);
    expect(cards[0].pause).toHaveBeenCalledTimes(1);
    start({ paused: true });
    expect(cards).toHaveLength(2);
    expect(cards[1].pause).toHaveBeenCalledTimes(1);
  });
});

// The movements are GSAP's own: here, from where they start and where they end.
describe('startWorkEffects: what moves in the bar', () => {
  const comes = (root) => {
    const said = root.querySelector('[data-where]').lastElementChild;
    expect(said, 'what the bar says').not.toBeNull();
    return said;
  };

  it('rolls its text up going forward, and down going back', () => {
    const { root } = start();
    tour.options.onPhase('lit', 1);
    expect(comes(root).textContent).toContain('DataInsight AI');
    expect(comes(root).style.transform).toBe('translate(0%, 100%)');
    tour.options.onPhase('lit', 0);
    expect(comes(root).textContent).toContain('TuyTu Tech');
    expect(comes(root).style.transform).toBe('translate(0%, -100%)');
  });

  it('opens a ring around the star that is reached, not again on the way of the same one', () => {
    const { root } = start();
    const ring = root.querySelector('.bar-burst');
    tour.options.onPhase('lit', 1);
    expect(ring?.style.opacity).toBe('0.8');
    ring.style.opacity = '0';
    tour.options.onPhase('compile', 1);
    expect(ring.style.opacity).toBe('0');
    // On the way to the next one, that one.
    tour.options.onPhase('next', 1);
    expect(ring.style.opacity).toBe('0.8');
  });

  it('puts its point where the journey says, and not at the star of the phase', () => {
    const { root } = start();
    const lit = () => [...root.querySelectorAll('.bar-line-on')].map((line) => (line.style.opacity === '1' ? Number.parseFloat(line.style.strokeDasharray) : 0));
    const head = root.querySelector('.bar-head');
    tour.options.onPhase('compiled', 1);
    expect(lit()).toEqual([0, 0, 0, 0, 0]);
    tour.options.onTravel(1.75);
    expect(lit()).toEqual([1, 0.75, 0, 0, 0]);
    expect(head.style.opacity).toBe('1');
    // The next one is announced, and the point is not there yet.
    tour.options.onPhase('next', 1);
    expect(lit()).toEqual([1, 0.75, 0, 0, 0]);
    // After the last star there is no line.
    tour.options.onTravel(6);
    expect(lit()).toEqual([1, 1, 1, 1, 1]);
    expect(head.style.opacity).toBe('0');
  });

  it('writes its text at once with the animations paused, and opens no ring', () => {
    const { root } = start({ paused: true });
    tour.options.onPhase('lit', 1);
    expect(root.querySelector('[data-where]').children).toHaveLength(1);
    expect(comes(root).style.transform).toBe('');
    expect(root.querySelector('.bar-burst').style.opacity).not.toBe('0.8');
  });

  it('leaves nothing behind when it is destroyed, and listens to nothing', () => {
    const { root, effects } = start();
    const net = root.querySelector('[data-net]');
    tour.options.onPhase('lit', 2);
    expect(net.querySelectorAll('svg')).toHaveLength(1);
    expect(net.querySelectorAll('[data-seen], [data-current]')).toHaveLength(3);
    effects.destroy();
    expect(net.querySelectorAll('svg, [data-seen], [data-current], [style]')).toHaveLength(0);
    net.querySelector('button').dispatchEvent(new Event('pointerenter'));
    expect(root.querySelector('[data-where]')).toBeEmptyDOMElement();
    // Mounted twice, as by StrictMode: one drawing.
    startWorkEffects(root, { paused: false }, ui.es.work);
    expect(net.querySelectorAll('svg')).toHaveLength(1);
  });

  it('ends what is moving when the animations are paused', () => {
    const { root, effects } = start();
    tour.options.onPhase('lit', 1);
    effects.setPaused(true);
    expect(root.querySelector('[data-where]').children).toHaveLength(1);
    expect(comes(root).style.transform).toBe('');
    expect(root.querySelector('.bar-burst').style.opacity).toBe('0');
  });
});

describe('startWorkEffects: a change of language', () => {
  const inEnglish = (root) => {
    for (const [i, button] of [...root.querySelectorAll('[data-tour-go]')].entries()) {
      button.dataset.kind = KINDS.en[i];
      button.querySelector('.sr-only').textContent = ['TuyTu Tech', 'DataInsight AI', 'RAG Chatbot', 'Pets', 'Sales Dashboards', 'Lab'][i];
    }
    for (const [i, h3] of [...root.querySelectorAll('h3')].entries()) h3.querySelector('span').textContent = ['TuyTu Tech', 'DataInsight AI', 'RAG Chatbot', 'Pets', 'Sales Dashboards', 'Lab'][i];
  };

  it('writes the bar again, and goes on with the journey as it was', () => {
    const { root, effects, where } = start();
    tour.options.onPhase('next', 3);
    const before = stars;
    inEnglish(root);
    effects.refreshTexts(ui.en.work);
    expect(where()).toBe('05 Sales Dashboards Power BI & Tableau');
    expect(tour.destroy).not.toHaveBeenCalled();
    expect(windows.every(({ live }) => live)).toBe(true);
    // A new constellation, with the same selection.
    expect(stars).not.toBe(before);
    expect(stars.select.mock.calls).toEqual([['pets']]);
    // And from then on.
    tour.options.onPhase('after', null);
    expect(where()).toBe('Tour complete my main stack');
  });

  it('measures again the titles still covered, and leaves the seen ones alone', () => {
    const { root, effects } = start();
    root.querySelector('[data-tour-stop]').dataset.panel = 'shown';
    tour.options.onStop(0, VALUES);
    effects.refreshTexts(ui.en.work);
    expect(titles.slice(1, 6).every(({ destroy }) => destroy.mock.calls.length === 1)).toBe(true);
    expect(titles.slice(6).map(({ el }) => el)).toEqual([...root.querySelectorAll('h3')].slice(1));
  });

  it('selects nothing in the free scene, and covers no title in flow', () => {
    mode = 'flow';
    const { effects } = start();
    effects.refreshTexts(ui.en.work);
    expect(stars.select).not.toHaveBeenCalled();
    expect(titles).toHaveLength(0);
  });
});

describe('startWorkEffects: when the captures are prepared', () => {
  const prepared = () => windows.filter(({ prepare }) => prepare.mock.calls.length > 0).length;

  it('waits at first, and prepares them after 3 s', () => {
    start();
    vi.advanceTimersByTime(2900);
    expect(prepared()).toBe(0);
    vi.advanceTimersByTime(200);
    expect(prepared()).toBe(6);
  });

  it('prepares them as soon as the page moves', () => {
    start();
    expect(prepared()).toBe(0);
    window.dispatchEvent(new Event('scroll'));
    expect(prepared()).toBe(6);
  });

  it('prepares them as soon as something of the chapter has the focus', () => {
    const { root } = start();
    root.querySelector('a').focus();
    expect(prepared()).toBe(6);
  });

  it('does not wait in a page that opens already scrolled', () => {
    vi.spyOn(window, 'scrollY', 'get').mockReturnValue(900);
    start();
    expect(prepared()).toBe(6);
    vi.restoreAllMocks();
  });

  it('prepares at once the ones of a later journey', () => {
    start();
    window.dispatchEvent(new Event('scroll'));
    tour.options.onMode('flow');
    tour.options.onMode('tour');
    expect(windows).toHaveLength(12);
    expect(prepared()).toBe(12);
  });
});
