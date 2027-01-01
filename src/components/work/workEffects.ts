// The work chapter's effects, wired as in lab-efectos' scroll-tour demo (demos/scroll-tour/main.ts
// at dda01d0). useWorkEffects.js loads this module with a dynamic import(), so GSAP stays out of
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
import { chapterBar, type BarTexts } from './chapterBar'
import { cardCaptures, type CardCaptures } from './cardCaptures'
import { openProject, type OpenProject } from './openProject'
import { stopWindow, type StopWindow } from './stopWindow'
import { restProgressOf } from './tourRoom'

/** How long the captures wait to be prepared in a page that nobody moves: the entry of the hero goes first. */
const PREPARE_MS = 3000
/** How long a stop that the page is taken to is waited for: someone may take the page elsewhere meanwhile. */
const SHOW_STOP_MS = 3000
/** How much of the constellation is left behind an open project. */
const SCENE_OPACITY = 0.03

export interface WorkEffectsOptions {
  /** "Pausar animaciones" at start. */
  paused: boolean
}

/** What the chapter's bar and the logs say (ui.<lang>.work). */
export interface WorkTexts extends BuildTexts, BarTexts {}

export interface WorkEffects {
  /** Pauses or resumes the constellation; the same state again does nothing. */
  setPaused(paused: boolean): void
  /** The page has written its texts in another language: what was measured from them is made again. */
  refreshTexts(texts: WorkTexts): void
  /** Takes the page to a stop at once, and tells when its window is in its place. */
  showStop(stop: number, signal: AbortSignal): Promise<void>
  destroy(): void
}

const techIds = new Map(stack.flatMap((area) => area.techs).map((tech) => [tech.name, tech.id]))

export function startWorkEffects(root: HTMLElement, options: WorkEffectsOptions, startTexts: WorkTexts): WorkEffects {
  let texts = startTexts
  const constellationEl = root.querySelector<HTMLElement>('[data-constellation]')!
  const word = root.querySelector<HTMLElement>('[data-word]') ?? undefined
  const stops = [...root.querySelectorAll<HTMLElement>('[data-tour-stop]')]
  /** The small windows, in the order of the stops. */
  const smalls = [...root.querySelectorAll<HTMLElement>('[data-mini]')]
  let paused = options.paused
  let destroyed = false
  const listening = new AbortController()
  /** The entry has been seen, or has been given up: a new constellation must not play it. */
  let entered = false

  const bar = chapterBar(root, { texts, paused, entry: !paused && !isInViewport(constellationEl) })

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
            bar?.enter()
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
      bar?.compile(stop, values.compile)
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
        bar?.endEntry()
      }
      select(selectionOf(now))
      bar?.show(now)
    },
    onTravel: (point) => bar?.place(point),
  })
  // The effect only knows of a focus that comes later.
  const focused = stops.findIndex((stop) => stop.querySelector('[data-tour-panel]')?.contains(document.activeElement))
  if (focused !== -1) tour.goTo(focused)

  // Only the keyboard gets to a link of a stop before its panel is ready. In flow there is no state: they are always there.
  root.addEventListener(
    'click',
    (event) => {
      const panel = (event.target as Element).closest('a')?.closest<HTMLElement>('[data-tour-stop]')?.dataset.panel
      if (panel !== undefined && panel !== 'ready') event.preventDefault()
    },
    { signal: listening.signal },
  )

  // A window of the constellation takes to its stop, as the buttons of the bar. The first tap on mobile, which
  // selects it, comes already cancelled; and with a key like Ctrl it is a link like any other.
  constellationEl.addEventListener(
    'click',
    (event) => {
      if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
      const item = (event.target as Element).closest('a')?.closest('li')
      if (!item) return
      event.preventDefault()
      const stop = smalls.findIndex((small) => item.contains(small))
      if (windows.length > 0) tour.goTo(stop)
      else stops[stop].scrollIntoView({ behavior: 'instant' })
      // With the keyboard, the focus goes too: during the journey the constellation is inert.
      if (event.detail === 0) stops[stop].querySelector<HTMLElement>('[data-tour-panel] a')?.focus({ preventScroll: true })
    },
    { signal: listening.signal },
  )

  return {
    async showStop(stop, signal) {
      if (windows.length === 0) {
        stops[stop].scrollIntoView({ behavior: 'instant' })
        return
      }
      // Not `tour.goTo`, which goes there by steps: an address takes to its stop at once. What is seen is there
      // at once too, or half a second later from the stop next to it, as it goes after the page.
      const top = root.getBoundingClientRect().top + window.scrollY
      window.scrollTo({ top: top + restProgressOf(stop) * (root.offsetHeight - window.innerHeight), behavior: 'instant' })
      const isThere = () =>
        stops[stop].dataset.panel === 'ready' && stops[stop].querySelector<HTMLElement>('[data-window]')!.dataset.state === 'open'
      const end = performance.now() + SHOW_STOP_MS
      while (!destroyed && !signal.aborted && !isThere() && performance.now() < end) await new Promise(requestAnimationFrame)
    },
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
      bar?.setPaused(paused)
    },
    refreshTexts(next) {
      if (destroyed) return
      texts = next
      // The effect only draws its lines again when the size of its root changes, and a text can
      // move the stars without changing it.
      stars.destroy()
      stars = startStars()
      if (selected !== null) stars.select(selected)
      coverTitles(windows.length > 0)
      for (const one of opened) one.refreshTexts(texts)
      bar?.refreshTexts(texts)
    },
    destroy() {
      if (destroyed) return
      destroyed = true
      listening.abort()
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
      bar?.destroy()
    },
  }
}
