// The work chapter's effects, wired as in lab-efectos' scroll-tour demo (demos/scroll-tour/main.ts
// at 1c3fbdb). useWorkEffects.js loads this module with a dynamic import(), so GSAP stays out of
// the initial bundle.
import { stack } from '../../data/stack'
import { workStops } from '../../data/work'
import { blockReveal, type BlockRevealInstance } from '../../effects/block-reveal/block-reveal'
import { constellation } from '../../effects/constellation/constellation'
import { scrollTour } from '../../effects/scroll-tour/scroll-tour'
import type { TourPhase } from '../../effects/scroll-tour/tour-position'
import { isInViewport } from '../../lib/is-in-viewport'
import { onEnterVisible } from '../../lib/on-enter-visible'
import type { BuildTexts } from './buildLog'
import { cardCaptures, type CardCaptures } from './cardCaptures'
import { openProject, type OpenProject } from './openProject'
import { stopWindow, type StopWindow } from './stopWindow'

/** How long the captures wait to be prepared in a page that nobody moves: the entry of the hero goes first. */
const PREPARE_MS = 3000
/** How much of the constellation is left behind an open project. */
const SCENE_OPACITY = 0.03

export interface WorkEffectsOptions {
  /** "Pausar animaciones" at start. */
  paused: boolean
}

/** What the chapter's bar and the logs say (ui.<lang>.work). */
export interface WorkTexts extends BuildTexts {
  title: string
  next: string
  share: string
  tourEnd: string
}

export interface WorkEffects {
  /** Pauses or resumes the constellation; the same state again does nothing. */
  setPaused(paused: boolean): void
  /** The page has written its texts in another language: what was measured from them is made again. */
  refreshTexts(texts: WorkTexts): void
  destroy(): void
}

const techIds = new Map(stack.flatMap((area) => area.techs).map((tech) => [tech.name, tech.id]))

export function startWorkEffects(root: HTMLElement, options: WorkEffectsOptions, startTexts: WorkTexts): WorkEffects {
  let texts = startTexts
  const constellationEl = root.querySelector<HTMLElement>('[data-constellation]')!
  const word = root.querySelector<HTMLElement>('[data-word]') ?? undefined
  const where = root.querySelector<HTMLElement>('[data-where]')
  const stops = [...root.querySelectorAll<HTMLElement>('[data-tour-stop]')]
  /** The small windows, in the order of the stops. */
  const smalls = [...root.querySelectorAll<HTMLElement>('[data-mini]')]
  let paused = options.paused
  let destroyed = false
  /** The entry has been seen, or has been given up: a new constellation must not play it. */
  let entered = false

  function startStars() {
    entered ||= paused || isInViewport(constellationEl)
    const stars = constellation(constellationEl, {
      background: word,
      deps: {
        // For the effect, a root in view has no entry. If it is not, the ring of the main stack
        // stops at the observer's first report.
        isInViewport: () => entered,
        onEnterVisible: (el, cb) =>
          onEnterVisible(el, () => {
            entered = true
            cb()
          }),
      },
    })
    if (paused) stars.pause()
    return stars
  }
  let stars = startStars()

  /** What the journey has lit. */
  let selected: string | null = null
  function select(id: string | null) {
    if (id === selected) return
    selected = id
    if (id === null) stars.clear()
    else stars.select(id)
  }

  /** How much of its technologies each stop has lit, from 0 to 1. */
  const lit = workStops.map(() => 0)
  /** The entry has already been ended for the journey. */
  let isEntryOver = false
  let now: { phase: TourPhase; stop: number | null } = { phase: 'before', stop: null }

  /** What is lit at a moment: in the lab, one project after another, and the last one stays. */
  function selectionOf({ phase, stop }: typeof now): string | null {
    if (stop === null) return null
    const { projects, bridge } = workStops[stop]
    if (phase === 'next' && bridge) return techIds.get(bridge)!
    return projects[Math.min(projects.length - 1, Math.floor(lit[stop] * projects.length))]
  }

  /** "02 DataInsight AI", as its panel says it. */
  const titleOf = (stop: number) =>
    `${workStops[stop].number} ${stops[stop].querySelector('h3 > span')!.textContent}`

  function sayWhere({ phase, stop }: typeof now): string {
    if (stop === null) return phase === 'before' ? texts.title : `✓ ${texts.tourEnd}`
    if (phase !== 'next') return titleOf(stop)
    const { bridge } = workStops[stop]
    return `${texts.next}: ${titleOf(stop + 1)}${bridge ? ` · ${texts.share} ${bridge}` : ''}`
  }

  /** The large windows, only during the journey. */
  let windows: StopWindow[] = []
  /** What moves around them, also only then. */
  let opened: OpenProject[] = []
  /** The captures that compile on their own, only out of it. */
  let cards: CardCaptures | null = null
  /** Whether the captures can be prepared already. */
  let isReady = window.scrollY > 0
  const waiting = new AbortController()
  function prepare() {
    waiting.abort()
    clearTimeout(timer)
    isReady = true
    for (const window of windows) window.prepare()
  }
  const timer = isReady ? undefined : setTimeout(prepare, PREPARE_MS)
  if (!isReady) {
    window.addEventListener('scroll', prepare, { passive: true, signal: waiting.signal })
    root.addEventListener('focusin', prepare, { signal: waiting.signal })
  }

  /** The titles that wait covered until their panel is seen, by stop: only the first time. */
  const covered = new Map<number, BlockRevealInstance>()
  const uncovered = new Set<number>()
  function coverTitles(isTour: boolean) {
    for (const title of covered.values()) title.destroy()
    covered.clear()
    if (!isTour) return
    for (const [i, stop] of stops.entries()) {
      if (!uncovered.has(i)) covered.set(i, blockReveal(stop.querySelector<HTMLElement>('h3')!, { trigger: 'manual' }))
    }
  }
  function uncoverTitle(stop: number) {
    if (uncovered.has(stop) || stops[stop].dataset.panel === 'hidden') return
    uncovered.add(stop)
    covered.get(stop)?.play()
  }

  const setPassed = (stop: number, isPassed: boolean) => smalls[stop].closest('li')!.toggleAttribute('data-passed', isPassed)

  const tour = scrollTour(root, {
    sceneOpacity: SCENE_OPACITY,
    onMode: (mode) => {
      cards?.destroy()
      cards = null
      for (const window of windows) window.destroy()
      windows = mode === 'tour' ? stops.map((stop, i) => stopWindow(stop, smalls[i])) : []
      if (isReady) for (const window of windows) window.prepare()
      for (const one of opened) one.destroy()
      opened = mode === 'tour' ? stops.map((stop) => openProject(stop, { texts, paused })) : []
      coverTitles(mode === 'tour')
      if (mode === 'flow') {
        cards = cardCaptures(stops)
        if (paused) cards.pause()
        select(null)
        for (const i of smalls.keys()) setPassed(i, false)
      }
    },
    onStop: (stop, values) => {
      lit[stop] = values.lit
      windows[stop]?.show(values)
      // First the one that is left, as a jump back tells of the new one before.
      for (const one of opened) one.leave()
      opened[stop]?.show(values.compile)
      uncoverTitle(stop)
      setPassed(stop, values.passed)
      if (stop === now.stop) select(selectionOf(now))
    },
    onPhase: (phase, stop) => {
      now = { phase, stop }
      // The windows come out of the row: by the first stop, everything in it has to be there.
      if (stop !== null && !isEntryOver) {
        isEntryOver = true
        entered = true
        stars.pause()
        if (!paused) stars.resume()
      }
      select(selectionOf(now))
      if (where) where.textContent = sayWhere(now)
    },
  })
  // The effect only knows of a focus that comes later.
  const focused = stops.findIndex((stop) => stop.querySelector('[data-tour-panel]')?.contains(document.activeElement))
  if (focused !== -1) tour.goTo(focused)

  return {
    setPaused(next) {
      if (destroyed || next === paused) return
      paused = next
      if (paused) {
        // Pausing ends the entry, even one that nobody has seen.
        entered = true
        stars.pause()
        cards?.pause()
      } else stars.resume()
      for (const one of opened) one.setPaused(paused)
    },
    refreshTexts(next) {
      if (destroyed) return
      texts = next
      // The effect only draws its lines again when the size of its root changes, and a text can
      // move the stars without changing it.
      stars.destroy()
      stars = startStars()
      if (selected !== null) stars.select(selected)
      // Before the bar, which reads the names from them: a cover that is left would be taken for one.
      coverTitles(windows.length > 0)
      for (const one of opened) one.refreshTexts(texts)
      if (where) where.textContent = sayWhere(now)
    },
    destroy() {
      if (destroyed) return
      destroyed = true
      waiting.abort()
      clearTimeout(timer)
      tour.destroy()
      cards?.destroy()
      cards = null
      for (const window of windows) window.destroy()
      windows = []
      for (const one of opened) one.destroy()
      opened = []
      coverTitles(false)
      stars.destroy()
      for (const i of smalls.keys()) setPassed(i, false)
      if (where) where.textContent = ''
    },
  }
}
