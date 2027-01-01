import gsap from 'gsap'
import { projects } from '../../data/projects'
import { workStops } from '../../data/work'
import type { TourPhase } from '../../effects/scroll-tour/tour-position'
import type { EffectInstance } from '../../lib/effect'

/** What the bar says (ui.<lang>.work); the names and what each project is come from the page. */
export interface BarTexts {
  title: string
  share: string
  mainStack: string
  tourEnd: string
}

export interface ChapterBar extends EffectInstance {
  /** Where the journey is. */
  show(now: { phase: TourPhase; stop: number | null }): void
  /** How much of a stop is compiled, from 0 to 1: the technologies around its star. */
  compile(stop: number, value: number): void
  /** Its entry, if it has not been seen nor ended yet. */
  enter(): void
  endEntry(): void
  setPaused(paused: boolean): void
  refreshTexts(texts: BarTexts): void
}

/** Where each star is, in shares of the width and of the height. */
const PLACES = [[0, 0.52], [0.18, 0.38], [0.38, 0.54], [0.6, 0.39], [0.79, 0.52], [1, 0.38]]
const DUST = 22
/** The letter of the bar at which the measures below are pixels. */
const LETTER = 13
const SVG = 'http://www.w3.org/2000/svg'

/** How many technologies each stop has: all of its projects', also the ones that its window leaves out. */
export const techCounts = workStops.map(
  (stop) => new Set(projects.filter(({ slug }) => stop.projects.includes(slug)).flatMap(({ technologies }) => technologies)).size,
)

function draw(tag: string, attributes: Record<string, string | number>, parent: Element): SVGElement {
  const el = document.createElementNS(SVG, tag)
  for (const [name, value] of Object.entries(attributes)) el.setAttribute(name, String(value))
  parent.append(el)
  return el
}

const share = (value: number) => Math.min(1, Math.max(0, value))

interface Said {
  /** In which order it comes: what comes later rolls up. */
  at: number
  number?: string
  name: string
  detail: string
  /** The technology at the end of `detail`, in the accent. */
  tech?: string
  /** With the dot of the main stack before it: it is its legend. */
  isKey?: boolean
}

export function chapterBar(root: HTMLElement, start: { texts: BarTexts; paused: boolean; entry: boolean }): ChapterBar | null {
  const bar = root.querySelector<HTMLElement>('[data-bar]')
  const where = root.querySelector<HTMLElement>('[data-where]')
  const net = root.querySelector<HTMLElement>('[data-net]')
  if (!bar || !where || !net) return null
  const buttons = [...net.querySelectorAll<HTMLElement>('[data-tour-go]')]
  let { texts, paused } = start
  let now: { phase: TourPhase; stop: number | null } = { phase: 'before', stop: null }
  /** The star under the cursor, or with the focus. */
  let peeked: number | null = null
  const listening = new AbortController()

  // What it says.

  const isBridge = () => now.phase === 'next' && now.stop !== null
  /** The project that the bar is about: on the way to the next one, that one. */
  const current = () => (now.stop === null ? null : isBridge() ? Math.min(now.stop + 1, workStops.length - 1) : now.stop)

  function project(i: number): Said {
    return { at: i, number: workStops[i].number, name: buttons[i].querySelector('.sr-only')!.textContent!.trim(), detail: buttons[i].dataset.kind ?? '' }
  }

  function toSay(): Said {
    if (peeked !== null) return project(peeked)
    const at = current()
    if (at === null) {
      const isBefore = now.phase === 'before'
      return { at: isBefore ? -1 : workStops.length, name: isBefore ? texts.title : texts.tourEnd, detail: texts.mainStack, isKey: true }
    }
    const tech = isBridge() ? workStops[now.stop!].bridge : undefined
    return tech ? { ...project(at), detail: texts.share, tech } : project(at)
  }

  function written({ number, name, detail, tech, isKey }: Said): HTMLElement {
    const el = document.createElement('span')
    const add = (parent: HTMLElement, tag: string, text: string) => {
      const child = document.createElement(tag)
      child.textContent = text
      parent.append(child)
      return child
    }
    if (number) {
      add(el, 'b', number)
      el.append(' ')
    }
    add(el, 'strong', name)
    el.append(' ')
    const small = add(el, 'small', '')
    if (isKey) add(small, 'i', '')
    small.append(detail)
    if (tech) {
      small.append(' ')
      add(small, 'em', tech)
    }
    return el
  }

  let said: Said | null = null
  function say(atOnce = paused) {
    const next = toSay()
    const el = written(next)
    const last = where!.lastElementChild
    if (last?.innerHTML === el.innerHTML) return
    const old = [...where!.children]
    const way = said && next.at < said.at ? -1 : 1
    said = next
    where!.append(el)
    const leave = () => old.forEach((one) => one.remove())
    if (atOnce || old.length === 0) {
      gsap.killTweensOf(old)
      leave()
      return
    }
    gsap.to(old, { yPercent: -100 * way, opacity: 0, duration: 0.26, ease: 'power2.in', overwrite: true, onComplete: leave })
    gsap.fromTo(el, { yPercent: 100 * way, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.34, delay: 0.1, ease: 'power3.out', clearProps: 'all' })
  }

  function peek(i: number | null) {
    peeked = i
    say()
  }
  for (const [i, button] of buttons.entries()) {
    const on = () => peek(i)
    const off = () => peek(null)
    button.addEventListener('pointerenter', on, { signal: listening.signal })
    button.addEventListener('pointerleave', off, { signal: listening.signal })
    button.addEventListener('focus', () => button.matches(':focus-visible') && on(), { signal: listening.signal })
    button.addEventListener('blur', off, { signal: listening.signal })
  }

  // Its constellation.

  const svg = document.createElementNS(SVG, 'svg')
  svg.setAttribute('aria-hidden', 'true')
  net.prepend(svg)
  const compiled = workStops.map(() => 0)
  /** Where the line is lit up to, in stops. */
  let travelled = 0
  let points: number[][] = []
  let lines: { off: SVGElement; on: SVGElement; from: number[]; to: number[] }[] = []
  let satellites: SVGElement[] = []
  let burst: SVGElement
  let head: SVGElement
  let scale = 1

  function drawNet() {
    const [width, height] = [net!.clientWidth, net!.clientHeight]
    scale = (Number.parseFloat(getComputedStyle(net!).fontSize) || LETTER) / LETTER
    gsap.killTweensOf(burst ?? null)
    svg.replaceChildren()
    points = PLACES.map(([x, y]) => [Math.round(x * width), Math.round(y * height)])
    const dust = draw('g', { class: 'bar-dust' }, svg)
    for (let i = 0; i < DUST; i++) {
      draw('circle', {
        cx: ((i * 0.618) % 1) * width * 1.08 - width * 0.04,
        cy: (0.08 + ((i * 0.377) % 1) * 0.78) * height,
        r: 0.5 + (i % 3) * 0.25,
        opacity: 0.25 + (i % 4) * 0.12,
      }, dust)
    }
    for (const [i, button] of buttons.entries()) {
      const { style } = button.parentElement!
      style.left = `${points[i][0]}px`
      style.top = `${points[i][1]}px`
      style.setProperty('--star', `${(6.5 + techCounts[i] * 0.2) * scale}px`)
    }
    lines = points.slice(1).map((end, i) => {
      const begin = points[i]
      const [dx, dy] = [end[0] - begin[0], end[1] - begin[1]]
      // Out of the stars.
      const gap = (11 * scale) / (Math.hypot(dx, dy) || 1)
      const from = [begin[0] + dx * gap, begin[1] + dy * gap]
      const to = [end[0] - dx * gap, end[1] - dy * gap]
      const line = (name: string) => draw('line', { class: name, x1: from[0], y1: from[1], x2: to[0], y2: to[1], pathLength: 1 }, svg)
      return { off: line('bar-line'), on: line('bar-line-on'), from, to }
    })
    satellites = points.map(([x, y], i) => {
      const group = draw('g', { class: 'bar-satellites' }, draw('g', { transform: `translate(${x} ${y})` }, svg))
      const spin = draw('g', { class: 'bar-spin' }, group)
      for (let j = 0; j < techCounts[i]; j++) {
        const turn = (j / techCounts[i]) * Math.PI * 2
        const radius = (j % 2 ? 14.5 : 12) * scale
        draw('circle', { cx: Math.cos(turn) * radius, cy: Math.sin(turn) * radius, r: 1.35 * scale }, spin)
      }
      return group
    })
    burst = draw('circle', { class: 'bar-burst', r: 6 * scale }, svg)
    head = draw('circle', { class: 'bar-head', r: 2 * scale }, svg)
    place(travelled)
    mark()
  }

  /**
   * Puts the point of the journey on the line, in stops: 1.5 is half way from the second to the third.
   * Until the lab's scroll-tour tells how the point travels, it only goes from star to star.
   */
  function place(position: number) {
    travelled = position
    for (const [i, { on }] of lines.entries()) {
      const lit = share(position - i)
      on.style.strokeDasharray = `${lit} 2`
      on.style.opacity = lit > 0 ? '1' : '0'
    }
    const line = lines[Math.floor(position)]
    const along = position % 1
    head.style.opacity = line && along > 0 ? '1' : '0'
    if (!line) return
    head.setAttribute('cx', String(line.from[0] + (line.to[0] - line.from[0]) * along))
    head.setAttribute('cy', String(line.from[1] + (line.to[1] - line.from[1]) * along))
  }

  /** The stars already seen, and the current one with its technologies. */
  function mark() {
    const at = current()
    const seen = now.phase === 'after' ? workStops.length : (at ?? 0)
    for (const [i, button] of buttons.entries()) {
      button.toggleAttribute('data-seen', i < seen)
      button.toggleAttribute('data-current', i === at)
      satellites[i].toggleAttribute('data-open', i === at)
      const lit = Math.round(compiled[i] * techCounts[i])
      for (const [j, dot] of [...satellites[i].querySelectorAll('circle')].entries()) dot.toggleAttribute('data-lit', j < lit)
    }
  }

  let arrived: number | null = null
  function arrive() {
    const at = current()
    if (at === arrived) return
    arrived = at
    if (at === null || paused) return
    burst.setAttribute('cx', String(points[at][0]))
    burst.setAttribute('cy', String(points[at][1]))
    gsap.fromTo(burst, { attr: { r: 6 * scale }, opacity: 0.8 }, { attr: { r: 26 * scale }, opacity: 0, duration: 0.7, ease: 'power2.out', overwrite: true })
  }

  drawNet()
  say(true)
  const resized = new ResizeObserver(() => {
    if (net.clientWidth === width && net.clientHeight === height) return
    ;[width, height] = [net.clientWidth, net.clientHeight]
    endEntry()
    drawNet()
  })
  let [width, height] = [net.clientWidth, net.clientHeight]
  resized.observe(net)

  // Its entry, with the gestures of the constellation's and at the same time.

  let entry: gsap.core.Timeline | null = null
  function endEntry() {
    entry?.progress(1).kill()
    entry = null
  }
  if (start.entry && !paused) {
    const mark = [...bar.querySelectorAll<SVGPathElement>('.bar-home path')]
    const stars = [...net.querySelectorAll('.bar-star')]
    const numbers = [...net.querySelectorAll('.bar-number')]
    const controls = [...bar.querySelectorAll('.bar-controls > *')]
    const timeline = gsap.timeline({ paused: true, defaults: { ease: 'power2.out', immediateRender: true }, onComplete: () => {
      entry = null
      // GSAP leaves where they turn around, or an empty attribute.
      for (const el of [...mark, ...stars, ...numbers, ...controls, where, where.parentElement!]) el.removeAttribute('style')
    } })
    for (const [i, path] of mark.entries()) {
      path.setAttribute('pathLength', '1')
      timeline
        .fromTo(path, { strokeDasharray: 1, strokeDashoffset: 1, strokeOpacity: 1, fillOpacity: 0 }, { strokeDashoffset: 0, duration: 0.7, ease: 'power2.inOut' }, i * 0.18)
        .to(path, { fillOpacity: 1, duration: 0.35, immediateRender: false }, 0.6 + i * 0.12)
        .to(path, { strokeOpacity: 0, duration: 0.2, immediateRender: false, clearProps: 'all' }, 1)
    }
    timeline
      .fromTo(where.parentElement, { '--rule': 0 }, { '--rule': 1, duration: 0.4, clearProps: '--rule' }, 0.3)
      .from(where, { opacity: 0, x: -6, duration: 0.4, clearProps: 'all' }, 0.45)
      .from(stars, { opacity: 0, scale: 0, duration: 0.36, ease: 'power3.out', stagger: 0.09, clearProps: 'all' }, 0.2)
      .from(svg.querySelector('.bar-dust'), { opacity: 0, duration: 0.8 }, 0.2)
      .from(numbers, { opacity: 0, x: -6, duration: 0.3, stagger: 0.09, clearProps: 'all' }, 0.26)
    for (const [i, { off }] of lines.entries()) {
      timeline.fromTo(off, { strokeDasharray: '0 2', opacity: 0 }, { strokeDasharray: '1 2', opacity: 1, duration: 0.24, ease: 'none' }, 0.7 + i * 0.12)
    }
    timeline.from(controls, { opacity: 0, x: -6, duration: 0.3, stagger: 0.09, clearProps: 'all' }, 0.9)
    entry = timeline
    // The keyboard gets here before the constellation is in view: the focus cannot be on what is not seen.
    bar.addEventListener('focusin', endEntry, { signal: listening.signal })
  }

  return {
    show(next) {
      now = next
      place(now.phase === 'after' ? workStops.length - 1 : (current() ?? 0))
      mark()
      arrive()
      say()
    },
    compile(stop, value) {
      if (compiled[stop] === value) return
      compiled[stop] = value
      mark()
    },
    enter: () => void entry?.play(),
    endEntry,
    setPaused(next) {
      paused = next
      if (!paused) return
      endEntry()
      gsap.killTweensOf(burst)
      burst.style.opacity = '0'
      const last = where.lastElementChild
      gsap.killTweensOf([...where.children])
      last?.removeAttribute('style')
      for (const one of [...where.children]) if (one !== last) one.remove()
    },
    refreshTexts(next) {
      texts = next
      say(true)
    },
    destroy() {
      endEntry()
      listening.abort()
      resized.disconnect()
      gsap.killTweensOf([burst, ...where.children])
      where.replaceChildren()
      svg.remove()
      for (const button of buttons) {
        button.parentElement!.removeAttribute('style')
        button.removeAttribute('data-seen')
        button.removeAttribute('data-current')
      }
    },
  }
}
