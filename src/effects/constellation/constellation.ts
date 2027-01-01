import { gsap } from 'gsap';
import type { SelectableEffect } from '../../lib/effect';
import { fontsReady } from '../../lib/fonts-ready';
import { isInViewport as isInRealViewport } from '../../lib/is-in-viewport';
import { onEnterVisible as onEnterRealVisible } from '../../lib/on-enter-visible';
import { onFontsLoaded } from '../../lib/on-fonts-loaded';
import { matchesMedia, onMediaChange } from '../../lib/on-media-change';
import { onSizeChange } from '../../lib/on-size-change';
import { onViewportChange } from '../../lib/on-viewport-change';
import { isPageVisible, onVisibilityChange } from '../../lib/on-visibility-change';
import { prefersReducedMotion as prefersRealReducedMotion } from '../../lib/prefers-reduced-motion';

export interface ConstellationDeps {
  /** Read once, at start (spec "prefers-reduced-motion"). */
  prefersReducedMotion(): boolean;
  /** Whether the root is rendered at start; if not (display: none), there is no entry (see NOTES.md). */
  isRendered(el: HTMLElement): boolean;
  /** Whether any part of the root is seen at start: then there is no entry (S37). */
  isInViewport(el: HTMLElement): boolean;
  /** Calls back once when the entry must start (S34, S35); returns a function that stops waiting. */
  onEnterVisible(el: HTMLElement, cb: () => void): () => void;
}

/** The entry's times, in ms (spec "Timing y easing"). */
export interface ConstellationEntryTimes {
  entryBackgroundAtMs: number;
  entryBackgroundMs: number;
  entryTitleAtMs: number;
  entryTitleMs: number;
  /** Between one galaxy and the next, for titles and stars. */
  entryGalaxyStaggerMs: number;
  entryStarAtMs: number;
  entryStarMs: number;
  /** Between one star and the next inside a galaxy. */
  entryStarStaggerMs: number;
  /** From a star to its name. */
  entryNameDelayMs: number;
  entryNameMs: number;
  entryChainAtMs: number;
  entryChainMs: number;
  entryWindowAtMs: number;
  entryWindowMs: number;
  entryWindowStaggerMs: number;
  /** The capture sweep, which starts with its window. */
  entryShotMs: number;
  entryLineAtMs: number;
  entryLineMs: number;
}

const ENTRY_TIMES: ConstellationEntryTimes = {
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

/** Every value of the spec's "Timing y easing" is an option with that default. */
export interface ConstellationOptions extends Partial<ConstellationEntryTimes> {
  /** Milliseconds of one pulse of a main star's ring. */
  pulseMs?: number;
  /** The ring's scale at the end of a pulse (it starts at 1). */
  pulseScale?: number;
  /** The ring's opacity at the start of a pulse (it ends at 0). */
  pulseOpacity?: number;
  /** Milliseconds of the mobile entry: one fade of the galaxies and the project row (spec "Móvil"). */
  entryMobileFadeMs?: number;
  /** The media query of the mobile mode (spec "Móvil"): no line layer, no pulse. */
  mobileQuery?: string;
  /** Optional background element, faded in by the entry to its own opacity. */
  background?: HTMLElement;
  /** Opacity of the lines at rest. */
  restLineOpacity?: number;
  /** Opacity of the selected piece's lines. */
  litLineOpacity?: number;
  /** Opacity of the other lines during a selection. */
  dimLineOpacity?: number;
  /** Opacity of the galaxy chains. */
  chainOpacity?: number;
  /** Milliseconds a selection takes to come in. */
  selectInMs?: number;
  /** Milliseconds a galaxy counter takes to count from 0 up to its value on a selection (spec "Timing y easing"). */
  counterCountMs?: number;
  /** Milliseconds a selected project's lines take to draw from its window to each tech (spec "Timing y easing"). */
  selectDrawMs?: number;
  /** Milliseconds a selection takes to go out. */
  selectOutMs?: number;
  /** Milliseconds between one lit tech and the next, in order of distance to the window. */
  litStaggerMs?: number;
  deps?: Partial<ConstellationDeps>;
}

const SVG_NS = 'http://www.w3.org/2000/svg';
/** The intent delay before the cursor selects (S16, S17). */
const INTENT_MS = 80;

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * The layout box of `el` in the coordinates of the root's padding box, without transforms:
 * `offsetLeft`/`offsetTop` summed up the `offsetParent` chain to the root (see NOTES.md).
 * Positioned ancestors in between add their border, since each offset starts at the
 * offset parent's padding edge.
 */
function layoutBox(el: HTMLElement, root: HTMLElement): Box {
  let x = 0;
  let y = 0;
  let node: HTMLElement | null = el;
  while (node && node !== root) {
    x += node.offsetLeft;
    y += node.offsetTop;
    const parent = node.offsetParent as HTMLElement | null;
    if (parent && parent !== root) {
      x += parent.clientLeft;
      y += parent.clientTop;
    }
    node = parent;
  }
  return { x, y, width: el.offsetWidth, height: el.offsetHeight };
}

export const constellation: SelectableEffect<ConstellationOptions> = (root, options = {}) => {
  const restLineOpacity = options.restLineOpacity ?? 0.15;
  const litLineOpacity = options.litLineOpacity ?? 0.32;
  const dimLineOpacity = options.dimLineOpacity ?? 0.1;
  const chainOpacity = options.chainOpacity ?? 0.22;
  const selectInMs = options.selectInMs ?? 180;
  const reducedMotion = (options.deps?.prefersReducedMotion ?? prefersRealReducedMotion)();
  // Mobile mode, read at start; it switches when the query changes (S52, setMode below).
  const mobileQuery = options.mobileQuery ?? '(max-width: 859px)';
  let mobile = matchesMedia(mobileQuery);
  const selectOutMs = options.selectOutMs ?? 260;
  const litStaggerMs = options.litStaggerMs ?? 18;
  const selectDrawMs = options.selectDrawMs ?? 300;
  const counterCountMs = options.counterCountMs ?? 200;
  // The durations are exposed on the root for the page's transitions (0ms with reduced motion).
  root.style.setProperty('--constellation-select-in', `${reducedMotion ? 0 : selectInMs}ms`);
  root.style.setProperty('--constellation-select-out', `${reducedMotion ? 0 : selectOutMs}ms`);

  const projects = new Map<string, HTMLElement>();
  for (const el of root.querySelectorAll<HTMLElement>('[data-project]')) projects.set(el.dataset.project!, el);
  const techs = new Map<string, HTMLElement>();
  for (const el of root.querySelectorAll<HTMLElement>('[data-tech]')) techs.set(el.dataset.tech!, el);

  // Relations, both ways, from each project's data-techs. Unknown ids are warned once each.
  const related = new Map<HTMLElement, HTMLElement[]>();
  const relations: { project: HTMLElement; tech: HTMLElement }[] = [];
  const unknown = new Set<string>();
  for (const project of projects.values()) {
    for (const id of (project.dataset.techs ?? '').split(/\s+/).filter(Boolean)) {
      const tech = techs.get(id);
      if (!tech) {
        if (!unknown.has(id)) console.warn(`constellation: data-techs names an unknown tech "${id}"; it is ignored.`);
        unknown.add(id);
        continue;
      }
      related.set(project, [...(related.get(project) ?? []), tech]);
      related.set(tech, [...(related.get(tech) ?? []), project]);
      relations.push({ project, tech });
    }
  }

  // Decorative line layer. It positions itself over the root (the page makes the root its
  // containing block), so it takes no room in a grid or flex root and never moves a piece,
  // and sits behind the pieces (the page makes the root a stacking context, see NOTES.md).
  const layer = document.createElementNS(SVG_NS, 'svg');
  layer.setAttribute('aria-hidden', 'true');
  Object.assign(layer.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', pointerEvents: 'none', zIndex: '-1' });
  // On mobile there is no layer (S49): the lines and chains stay in memory, out of the page.
  if (!mobile) root.prepend(layer);

  // One line per relation: from the top-centre of the window (or capture) to the centre of the tech's dot.
  const lines = relations.map(({ project, tech }) => {
    const line = document.createElementNS(SVG_NS, 'line');
    // Not data-project / data-tech: those mark the pieces, and the layer sits inside the root.
    line.setAttribute('data-line-project', project.dataset.project!);
    line.setAttribute('data-line-tech', tech.dataset.tech!);
    // One unit long, so the entry and the selection draw it with a dash of 1 (see NOTES.md).
    line.setAttribute('pathLength', '1');
    layer.append(line);
    return { line, project, tech, dot: tech.querySelector<HTMLElement>('[data-tech-dot]') ?? tech };
  });

  // One chain per galaxy, through the centre of each star's dot, in the stars' order.
  const chains = [...root.querySelectorAll<HTMLElement>('[data-galaxy]')].map((galaxy) => {
    const chain = document.createElementNS(SVG_NS, 'polyline');
    chain.setAttribute('data-line-galaxy', galaxy.dataset.galaxy!);
    chain.setAttribute('fill', 'none');
    layer.append(chain);
    const dots = [...galaxy.querySelectorAll<HTMLElement>('[data-tech]')].map((tech) => tech.querySelector<HTMLElement>('[data-tech-dot]') ?? tech);
    return { chain, dots };
  });

  /**
   * Updates the coordinates of the lines and chains created above; it never creates or
   * replaces them, so a redraw keeps a selection's state, GSAP's opacity or a half-drawn
   * trace (see NOTES.md).
   */
  function drawLines() {
    for (const { chain, dots } of chains) {
      const points = dots.map((dot) => {
        const box = layoutBox(dot, root);
        return `${box.x + box.width / 2},${box.y + box.height / 2}`;
      });
      chain.setAttribute('points', points.join(' '));
    }
    for (const { line, project, dot } of lines) {
      const from = layoutBox(project, root);
      const to = layoutBox(dot, root);
      line.setAttribute('x1', String(from.x + from.width / 2));
      line.setAttribute('y1', String(from.y));
      line.setAttribute('x2', String(to.x + to.width / 2));
      line.setAttribute('y2', String(to.y + to.height / 2));
    }
  }
  drawLines();
  // The line opacities are the effect's (spec "Timing y easing"); their colour is the page's.
  gsap.set(lines.map(({ line }) => line), { opacity: restLineOpacity });
  gsap.set(chains.map(({ chain }) => chain), { opacity: chainOpacity });
  // Redraw when the root's size changes (S9).
  const stopSizeChange = onSizeChange(root, drawLines);

  // Entry (spec "Timing y easing"): one paused timeline, built at start unless the root is
  // already seen (S37), and started once by onEnterVisible (S34, S35). Built with from-values
  // written at once, so nothing shows before it starts (see NOTES.md).
  const times: ConstellationEntryTimes = { ...ENTRY_TIMES };
  for (const key of Object.keys(ENTRY_TIMES) as (keyof ConstellationEntryTimes)[]) {
    times[key] = options[key] ?? ENTRY_TIMES[key];
  }
  const isRendered = options.deps?.isRendered ?? ((el: HTMLElement) => el.getClientRects().length > 0);
  const isInViewport = options.deps?.isInViewport ?? isInRealViewport;
  const onEnterVisible = options.deps?.onEnterVisible ?? onEnterRealVisible;
  let entry: gsap.core.Timeline | undefined;
  /** What the entry animates, with each one's inline transition before it. */
  const entryTargets = new Map<HTMLElement | SVGElement, string>();
  let stopEnter = () => {};
  // A root that is not rendered gets no entry either: GSAP would reorder its nodes and every
  // measure would be zero (see NOTES.md).
  // With reduced motion, no entry either: everything is in its final state from the start (S54).
  if (!reducedMotion && isRendered(root) && !isInViewport(root)) {
    entry = buildEntry();
    stopEnter = onEnterVisible(root, () => entry?.play());
  }

  // Pulse of the main stack (S14): one timeline holding one endless tween per main star's dot,
  // which animates the two variables the page's ring reads; star i of n starts i × period / n
  // into it, in the page's order (see NOTES.md).
  const pulseMs = options.pulseMs ?? 2800;
  const pulseScale = options.pulseScale ?? 1.25;
  const pulseOpacity = options.pulseOpacity ?? 0.6;
  const mainDots = [...root.querySelectorAll<HTMLElement>('[data-tech][data-main] [data-tech-dot]')];
  const pulse = gsap.timeline({ paused: true });
  mainDots.forEach((dot, i) => {
    pulse.fromTo(
      dot,
      { '--ring-scale': 1, '--ring-opacity': pulseOpacity },
      // Not written at creation: until its offset, each ring keeps the sheet's rest (the same values).
      { '--ring-scale': pulseScale, '--ring-opacity': 0, duration: pulseMs / 1000, ease: 'power2.out', repeat: -1, immediateRender: false },
      (i * pulseMs) / mainDots.length / 1000,
    );
  });
  // The pulse runs only while nothing holds it; each reason is kept apart (S15, S43). Seeded
  // at once, so it never starts for an instant when it cannot run (see NOTES.md).
  type PulseHold = 'offscreen' | 'hidden' | 'paused' | 'selection' | 'mobile' | 'reduced';
  const pulseHeld = new Set<PulseHold>();
  if (!(options.deps?.isInViewport ?? isInRealViewport)(root)) pulseHeld.add('offscreen');
  if (!isPageVisible()) pulseHeld.add('hidden');
  // No pulse on mobile (spec "Móvil"), for as long as the mobile mode lasts.
  if (mobile) pulseHeld.add('mobile');
  // Nor with reduced motion, ever (S54).
  if (reducedMotion) pulseHeld.add('reduced');
  function holdPulse(reason: PulseHold, held: boolean): void {
    // After destroy() the pulse is gone: nothing may restart it.
    if (destroyed) return;
    const wasHeld = pulseHeld.size > 0;
    if (held) pulseHeld.add(reason);
    else pulseHeld.delete(reason);
    if (pulseHeld.size > 0 && !wasHeld) stopPulse();
    if (pulseHeld.size === 0 && wasHeld) pulse.restart();
  }
  /** Stopped, the ring is back to the sheet's still rest: the variables are removed, never frozen mid-cycle. */
  function stopPulse(): void {
    pulse.pause();
    for (const dot of mainDots) {
      dot.style.removeProperty('--ring-scale');
      dot.style.removeProperty('--ring-opacity');
    }
  }
  if (pulseHeld.size > 0) stopPulse();
  else pulse.play();
  const stopViewportChange = onViewportChange(root, (inViewport) => holdPulse('offscreen', !inViewport));
  const stopVisibilityChange = onVisibilityChange((visible) => holdPulse('hidden', !visible));

  function buildEntry(): gsap.core.Timeline {
    const s = (ms: number) => ms / 1000;
    // autoRound off: GSAP rounds px values to whole pixels, which turns the dash of a line one
    // unit long (pathLength="1") into a jump from 1 to 0 (see NOTES.md).
    const timeline = gsap.timeline({ paused: true, onComplete: finishEntry, defaults: { ease: 'power2.out', lazy: false, immediateRender: true, autoRound: false } });
    const t = times;
    // Every target leaves the page's transitions out of the entry before its tween is created:
    // a CSS transition on the same property fights the tween (see NOTES.md). Its inline value is
    // kept and put back by finishEntry().
    const still = (targets: Element | Element[]) => {
      for (const el of [targets].flat() as (HTMLElement | SVGElement)[]) {
        if (entryTargets.has(el)) continue;
        entryTargets.set(el, el.style.transition);
        el.style.transition = 'none';
      }
    };
    const from = (targets: Element | Element[], vars: gsap.TweenVars, at: number) => {
      still(targets);
      timeline.from(targets, vars, at);
    };
    const fromTo = (targets: Element | Element[], start: gsap.TweenVars, end: gsap.TweenVars, at: number) => {
      still(targets);
      timeline.fromTo(targets, start, end, at);
    };
    // Windows: the numbered ones and each group window, in the page's order (the project row).
    const windows = [...root.querySelectorAll<HTMLElement>('[data-project], [data-project-group]')].filter(
      (el) => !el.parentElement?.closest('[data-project-group]'),
    );
    // On mobile the entry is one fade of the galaxies and the row, all at once (S53).
    if (mobile) {
      const faders = [...root.querySelectorAll<HTMLElement>('[data-galaxy]'), ...windows];
      fromTo(faders, { opacity: 0 }, { opacity: 1, duration: s(options.entryMobileFadeMs ?? 400) }, 0);
      return timeline;
    }
    if (options.background) {
      from(options.background, { opacity: 0, duration: s(t.entryBackgroundMs) }, s(t.entryBackgroundAtMs));
    }
    root.querySelectorAll<HTMLElement>('[data-galaxy]').forEach((galaxy, g) => {
      const title = galaxy.querySelector('[data-galaxy-title]');
      if (title) from(title, { opacity: 0, x: -6, duration: s(t.entryTitleMs) }, s(t.entryTitleAtMs + g * t.entryGalaxyStaggerMs));
      galaxy.querySelectorAll<HTMLElement>('[data-tech]').forEach((tech, j) => {
        const at = t.entryStarAtMs + g * t.entryGalaxyStaggerMs + j * t.entryStarStaggerMs;
        const dot = tech.querySelector('[data-tech-dot]');
        if (dot) from(dot, { opacity: 0, scale: 0, duration: s(t.entryStarMs), ease: 'power3.out' }, s(at));
        // The name: the button's children other than the dot (see NOTES.md).
        const name = [...tech.children].filter((child) => !child.matches('[data-tech-dot]'));
        if (name.length) from(name, { opacity: 0, x: -6, duration: s(t.entryNameMs) }, s(at + t.entryNameDelayMs));
      });
    });
    const drawn = { strokeDasharray: 1, strokeDashoffset: 1 };
    for (const { chain } of chains) {
      chain.setAttribute('pathLength', '1');
      fromTo(chain, drawn, { strokeDashoffset: 0, duration: s(t.entryChainMs), ease: 'power2.inOut' }, s(t.entryChainAtMs));
    }
    windows.forEach((win, i) => {
      const at = s(t.entryWindowAtMs + i * t.entryWindowStaggerMs);
      from(win, { opacity: 0, y: 16, duration: s(t.entryWindowMs) }, at);
      // The capture sweep: mask and image move together, so the image stays still (S36).
      for (const mask of win.querySelectorAll<HTMLElement>('[data-shot] > [data-shot-mask]')) {
        const image = mask.firstElementChild;
        if (!image) continue;
        fromTo(mask, { yPercent: 100 }, { yPercent: 0, duration: s(t.entryShotMs) }, at);
        fromTo(image, { yPercent: -100 }, { yPercent: 0, duration: s(t.entryShotMs) }, at);
      }
    });
    for (const { line } of lines) {
      fromTo(line, { ...drawn, opacity: 0 }, { strokeDashoffset: 0, opacity: restLineOpacity, duration: s(t.entryLineMs) }, s(t.entryLineAtMs));
    }
    return timeline;
  }

  /**
   * The end of the entry: its final state, then every inline style it wrote is removed by an
   * explicit list, so the sheet's state rules apply again, and the inline transitions are put
   * back. The lines' opacity is the effect's: it follows the current selection (see NOTES.md).
   */
  function finishEntry(): void {
    // No entry is waited for any longer (S41: none follows a pause()).
    stopEnter();
    // Done mark: the entry is finished once; onComplete, pause() and destroy() may each call this.
    if (!entry) return;
    const timeline = entry;
    entry = undefined;
    timeline.progress(1, true);
    timeline.kill();
    const targets = [...entryTargets.keys()];
    const shapes = new Set<Element>([...lines.map(({ line }) => line), ...chains.map(({ chain }) => chain)]);
    gsap.set(targets.filter((el) => !shapes.has(el)), { clearProps: 'opacity,transform,translate,rotate,scale' });
    gsap.set([...shapes], { clearProps: 'stroke-dasharray,stroke-dashoffset' });
    setLineOpacities();
    for (const [el, transition] of entryTargets) el.style.transition = transition;
    entryTargets.clear();
  }
  // Redraw when the fonts finish loading (S10); never after destroy(), and a failed wait is ignored.
  let destroyed = false;
  fontsReady().then(
    () => {
      if (!destroyed) drawLines();
    },
    () => {},
  );
  // And whenever fonts that start loading later finish (a weight first used after a selection).
  const stopFontsLoaded = onFontsLoaded(drawLines);

  // The single entry point for every selection change: select(), the cursor and, later, focus
  // and clicks (the S32 lock goes here). The selected piece, its relations lit, every other
  // project and tech dim.
  const pieces = [...root.querySelectorAll<HTMLElement>('[data-project], [data-tech]')];
  const galaxies = [...root.querySelectorAll<HTMLElement>('[data-galaxy]')].map((galaxy) => ({
    galaxy,
    techs: [...galaxy.querySelectorAll<HTMLElement>('[data-tech]')],
    counter: galaxy.querySelector<HTMLElement>('[data-galaxy-count]'),
  }));
  // Group windows and their captures (each capture is its own project).
  const groups = [...root.querySelectorAll<HTMLElement>('[data-project-group]')].map((group) => ({
    group,
    captures: [...group.querySelectorAll<HTMLElement>('[data-project]')],
  }));
  // The HTML numbers, read at start: the counters go back to them at rest.
  const htmlCounts = galaxies.map(({ counter }) => counter?.textContent ?? null);
  let marked: HTMLElement[] = [];
  /** Each line at once at the opacity of its state (lit, dim, or rest when it has none). */
  function setLineOpacities(): void {
    for (const { line } of lines) {
      const state = line.getAttribute('data-state');
      gsap.set(line, { opacity: state === 'lit' ? litLineOpacity : state === 'dim' ? dimLineOpacity : restLineOpacity, overwrite: true });
    }
  }
  // Galaxy counters: on a selection each one counts from 0 up to its value, digits only; at
  // rest, with reduced motion or to 0, the value at once. A new value stops the count under way.
  const counting = new Map<HTMLElement, gsap.core.Tween>();
  function showCount(counter: HTMLElement, value: string, count: boolean): void {
    counting.get(counter)?.kill();
    counting.delete(counter);
    const target = Number(value);
    if (!count || reducedMotion || !(target > 0)) {
      counter.textContent = value;
      return;
    }
    const shown = { value: 0 };
    counter.textContent = '0';
    counting.set(
      counter,
      gsap.to(shown, {
        value: target,
        duration: counterCountMs / 1000,
        ease: 'none',
        onUpdate: () => void (counter.textContent = String(Math.round(shown.value))),
        onComplete: () => void counting.delete(counter),
      }),
    );
  }
  /** The selection shown now (undefined at rest). */
  let current: HTMLElement | undefined;
  function setSelection(el: HTMLElement | undefined): void {
    current = el;
    // Any selection holds the pulse: the cursor's, the focus's, the pinned one or one from outside (S43).
    holdPulse('selection', el !== undefined);
    for (const other of marked) {
      other.removeAttribute('data-state');
      other.style.removeProperty('--constellation-delay');
    }
    marked = [];
    if (!el) {
      // Rest: no states, the counters' HTML numbers, the lines back to their rest opacity.
      for (const { group } of groups) group.removeAttribute('data-state');
      galaxies.forEach(({ galaxy, counter }, i) => {
        galaxy.removeAttribute('data-state');
        if (counter && htmlCounts[i] !== null) showCount(counter, htmlCounts[i]!, false);
      });
      for (const { line } of lines) {
        line.removeAttribute('data-state');
        gsap.to(line, { opacity: restLineOpacity, duration: reducedMotion ? 0 : selectOutMs / 1000, ease: 'power2.out', overwrite: 'auto' });
      }
      root.removeAttribute('data-selection');
      return;
    }
    const lit = new Set(related.get(el) ?? []);
    for (const piece of pieces) piece.setAttribute('data-state', piece === el ? 'selected' : lit.has(piece) ? 'lit' : 'dim');
    marked = pieces;
    // A project's techs light up in order of distance from the lines' origin (top centre of the
    // window) to each dot's centre, litStaggerMs apart; ties keep the HTML order. All states are
    // set at once: the page delays the transition with the variable (see NOTES.md).
    if (el.dataset.project !== undefined) {
      const origin = layoutBox(el, root);
      const distance = (tech: HTMLElement) => {
        const dot = layoutBox(tech.querySelector<HTMLElement>('[data-tech-dot]') ?? tech, root);
        return Math.hypot(dot.x + dot.width / 2 - (origin.x + origin.width / 2), dot.y + dot.height / 2 - origin.y);
      };
      pieces
        .filter((piece) => piece.dataset.tech !== undefined && lit.has(piece))
        .map((tech) => ({ tech, distance: distance(tech) }))
        .sort((a, b) => a.distance - b.distance)
        .forEach(({ tech }, i) => tech.style.setProperty('--constellation-delay', `${reducedMotion ? 0 : i * litStaggerMs}ms`));
    }
    // A group window is lit if one of its captures is selected or lit, dim otherwise, like a
    // window (see NOTES.md).
    for (const { group, captures } of groups) {
      group.setAttribute('data-state', captures.some((capture) => capture === el || lit.has(capture)) ? 'lit' : 'dim');
    }
    // Each galaxy counts its lit or selected techs; one with none is dim. One calculation for
    // the counter and the state (see NOTES.md).
    for (const { galaxy, techs: inGalaxy, counter } of galaxies) {
      const count = inGalaxy.filter((tech) => tech === el || lit.has(tech)).length;
      if (counter) showCount(counter, String(count), true);
      if (count === 0) galaxy.setAttribute('data-state', 'dim');
      else galaxy.removeAttribute('data-state');
    }
    for (const { line, project, tech } of lines) {
      const lit = project === el || tech === el;
      line.setAttribute('data-state', lit ? 'lit' : 'dim');
      gsap.to(line, { opacity: lit ? litLineOpacity : dimLineOpacity, duration: reducedMotion ? 0 : selectInMs / 1000, ease: 'power2.out', overwrite: 'auto' });
      // A selected project's lines draw from its window to each tech; never with reduced motion
      // (spec "Timing y easing", see NOTES.md). The dash goes once drawn.
      if (project === el && !reducedMotion) {
        gsap.fromTo(
          line,
          { strokeDasharray: 1, strokeDashoffset: 1 },
          // autoRound off: GSAP rounds px values to whole pixels, and the line is 1 long.
          { strokeDashoffset: 0, duration: selectDrawMs / 1000, ease: 'power2.out', overwrite: 'auto', autoRound: false, onComplete: () => void gsap.set(line, { clearProps: 'stroke-dasharray,stroke-dashoffset' }) },
        );
      }
    }
    root.setAttribute('data-selection', el.dataset.project !== undefined ? `project:${el.dataset.project}` : `tech:${el.dataset.tech}`);
  }

  // Every tech is a toggle while the effect runs: aria-pressed "false" unless the HTML brings its
  // own value, which is kept and restored by destroy() (see NOTES.md).
  const htmlPressed = new Map<HTMLElement, string | null>();
  for (const tech of techs.values()) {
    htmlPressed.set(tech, tech.getAttribute('aria-pressed'));
    if (!tech.hasAttribute('aria-pressed')) tech.setAttribute('aria-pressed', 'false');
  }

  // The pinned selection: a click on a tech pins it (S28). Leaving a piece the cursor or the
  // focus selected goes back to it instead of rest.
  let pinned: HTMLElement | undefined;
  function pin(tech: HTMLElement): void {
    pinned?.setAttribute('aria-pressed', 'false');
    pinned = tech;
    tech.setAttribute('aria-pressed', 'true');
    setSelection(tech);
  }

  // Cursor handlers, grouped so they can be switched on or off by mode (desktop or mobile, S52).
  // Over a project or a tech for the intent delay, it is selected. Leaving a piece the cursor
  // selected goes back to the previous state after the same delay; entering another piece
  // meanwhile cancels that and selects the new one at once, so crossing the gap between pieces
  // never flashes the rest state (see NOTES.md). Leaving before the delay, or destroy(), cancels
  // the timer.
  let timer: ReturnType<typeof setTimeout> | undefined;
  let cursorSelected = false;
  // While there is an outside selection (select(id)), the cursor, the focus, the clicks and
  // Escape change nothing (S32): every interaction handler goes through this one wrapper.
  let outside = false;
  const fromUser =
    <E extends Event>(handler: (event: E) => void) =>
    (event: E) => {
      if (!outside) handler(event);
    };
  const cancelTimer = () => {
    clearTimeout(timer);
    timer = undefined;
  };
  /** The piece an element stands for: the one the maps hold for its project or tech id. */
  const pieceOf = (target: HTMLElement) =>
    target.dataset.project !== undefined ? projects.get(target.dataset.project) : techs.get(target.dataset.tech!);
  const onPieceEnter = fromUser((event: Event) => {
    const el = pieceOf(event.currentTarget as HTMLElement);
    if (!el) return;
    cancelTimer();
    if (cursorSelected) {
      setSelection(el);
      return;
    }
    timer = setTimeout(() => {
      timer = undefined;
      cursorSelected = true;
      setSelection(el);
    }, INTENT_MS);
  });
  const onPieceLeave = fromUser(() => {
    cancelTimer();
    if (!cursorSelected) return;
    timer = setTimeout(() => {
      timer = undefined;
      cursorSelected = false;
      setSelection(pinned);
    }, INTENT_MS);
  });
  const pieceEls = [...root.querySelectorAll<HTMLElement>('[data-project], [data-tech]')];
  const cursor = {
    on() {
      for (const el of pieceEls) {
        el.addEventListener('pointerenter', onPieceEnter);
        el.addEventListener('pointerleave', onPieceLeave);
      }
    },
    off() {
      cancelTimer();
      cursorSelected = false;
      for (const el of pieceEls) {
        el.removeEventListener('pointerenter', onPieceEnter);
        el.removeEventListener('pointerleave', onPieceLeave);
      }
    },
  };
  // No cursor on mobile (spec "Móvil"): a tap fires pointerenter, which would select through the timer.
  if (!mobile) cursor.on();

  // Keyboard focus does the same as the cursor (S23), in its own group: whether it is switched
  // off on mobile is S52's. Only a visible focus (:focus-visible, the keyboard's) counts, so
  // neither a tap nor the focus a mouse click gives selects this way (see NOTES.md).
  const onPieceFocus = fromUser((event: Event) => {
    if ((event.currentTarget as HTMLElement).matches(':focus-visible')) onPieceEnter(event);
  });
  const focus = {
    on() {
      for (const el of pieceEls) {
        el.addEventListener('focusin', onPieceFocus);
        el.addEventListener('focusout', onPieceLeave);
      }
    },
    off() {
      for (const el of pieceEls) {
        el.removeEventListener('focusin', onPieceFocus);
        el.removeEventListener('focusout', onPieceLeave);
      }
    },
  };
  focus.on();

  function unpin(): void {
    pinned?.setAttribute('aria-pressed', 'false');
    pinned = undefined;
    setSelection(undefined);
  }

  // Clicks (and taps) on a tech pin it, or unpin it when it is the pinned one (S29), in their
  // own group: they work in both modes (S51).
  const onTechClick = fromUser((event: Event) => {
    const tech = pieceOf(event.currentTarget as HTMLElement);
    if (!tech) return;
    cancelTimer();
    cursorSelected = false;
    tapped = undefined;
    if (tech === pinned) unpin();
    else pin(tech);
  });
  // Escape unpins (S29). On the document, since a click does not focus the button in every
  // browser; but it leaves alone an Escape another component already handled (defaultPrevented)
  // or one typed in a field (see NOTES.md).
  const onKeydown = fromUser((event: KeyboardEvent) => {
    if (event.key !== 'Escape' || !(pinned || tapped) || event.defaultPrevented) return;
    const target = document.activeElement as HTMLElement | null;
    if (target && (target.matches('input, textarea, select') || target.isContentEditable)) return;
    cancelTimer();
    cursorSelected = false;
    // A tapped project goes first, back to the pinned tech; then the pinned tech.
    if (tapped) endTap();
    else unpin();
  });
  const techEls = [...root.querySelectorAll<HTMLElement>('[data-tech]')];
  const clicks = {
    on() {
      for (const el of techEls) el.addEventListener('click', onTechClick);
      document.addEventListener('keydown', onKeydown);
    },
    off() {
      for (const el of techEls) el.removeEventListener('click', onTechClick);
      document.removeEventListener('keydown', onKeydown);
    },
  };
  clicks.on();

  // Taps on mobile (S50): a tap on a project that is not the tapped one selects it and does
  // not navigate; a tap on the tapped one follows its link. The tapped selection ends with
  // another tap that selects something else, a tap outside every project and tech, Escape or
  // clear(), back to the pinned tech or to rest (see NOTES.md).
  let tapped: HTMLElement | undefined;
  function endTap(): void {
    tapped = undefined;
    setSelection(pinned);
  }
  const onProjectTap = fromUser((event: Event) => {
    const project = pieceOf(event.currentTarget as HTMLElement);
    if (!project || project === tapped) return;
    event.preventDefault();
    cancelTimer();
    cursorSelected = false;
    tapped = project;
    setSelection(project);
  });
  const onDocumentTap = fromUser((event: Event) => {
    if (!tapped || event.defaultPrevented) return;
    if ((event.target as Element | null)?.closest?.('[data-project], [data-tech]')) return;
    endTap();
  });
  const projectEls = [...root.querySelectorAll<HTMLElement>('[data-project]')];
  const taps = {
    on() {
      for (const el of projectEls) el.addEventListener('click', onProjectTap);
      document.addEventListener('click', onDocumentTap);
    },
    off() {
      tapped = undefined;
      for (const el of projectEls) el.removeEventListener('click', onProjectTap);
      document.removeEventListener('click', onDocumentTap);
    },
  };
  if (mobile) taps.on();

  // Mode switch (S52): crossing the mobile query either way. A switch finishes the entry, as
  // pause() does; the passing selection (the cursor's, the focus's or a tapped project) ends,
  // back to the pinned tech or rest, while an outside selection is kept (see NOTES.md). The
  // layer is kept out of the page on mobile and the same node comes back on desktop, redrawn,
  // its lines at the state and opacity of the selection.
  function setMode(next: boolean): void {
    if (destroyed || next === mobile) return;
    mobile = next;
    finishEntry();
    cancelTimer();
    cursorSelected = false;
    if (mobile) {
      cursor.off();
      layer.remove();
      taps.on();
    } else {
      taps.off();
      root.prepend(layer);
      drawLines();
      cursor.on();
    }
    tapped = undefined;
    holdPulse('mobile', mobile);
    setSelection(outside ? current : pinned);
    setLineOpacities();
  }
  const stopMediaChange = onMediaChange(mobileQuery, setMode);

  return {
    destroy() {
      destroyed = true;
      stopSizeChange();
      stopFontsLoaded();
      finishEntry();
      stopViewportChange();
      stopVisibilityChange();
      stopMediaChange();
      pulse.kill();
      cursor.off();
      focus.off();
      clicks.off();
      taps.off();
      setSelection(undefined);
      layer.remove();
      root.style.removeProperty('--constellation-select-in');
      root.style.removeProperty('--constellation-select-out');
      // A style attribute left empty goes too: the root had none, or only the effect's variables.
      if (root.getAttribute('style')?.trim() === '') root.removeAttribute('style');
      // aria-pressed back to its HTML value (absent in the demo).
      for (const [tech, value] of htmlPressed) {
        if (value === null) tech.removeAttribute('aria-pressed');
        else tech.setAttribute('aria-pressed', value);
      }
    },
    pause() {
      holdPulse('paused', true);
      finishEntry();
    },
    resume() {
      holdPulse('paused', false);
    },
    select(id) {
      // After destroy() nothing reacts, not even a selection from outside (S45).
      if (destroyed) return;
      const project = projects.get(id);
      const tech = project ? undefined : techs.get(id);
      const el = project ?? tech;
      // An unknown id changes nothing, and does not lock the interaction either.
      if (!el) return;
      outside = true;
      cancelTimer();
      cursorSelected = false;
      setSelection(el);
    },
    clear() {
      // The outside selection is over: back to the pinned one, or to rest (S33). A pending cursor
      // timer is cancelled, so clear() leaves exactly that state.
      if (destroyed) return;
      outside = false;
      cancelTimer();
      cursorSelected = false;
      // A tapped project ends too (mobile, S50).
      tapped = undefined;
      setSelection(pinned);
    },
  };
};
