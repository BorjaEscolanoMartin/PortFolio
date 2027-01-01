import { expect, test } from '@playwright/test'

// Going from one project to another in the journey, as its page wires it (docs/plans/rediseno-trabajo.md, L54):
// the steps themselves are tested in lab-efectos.

const START = '/PortFolio/?lang=es'
const REST = 0.74
const LAB = 5
/** A change of project takes 4.3 s, and a loaded machine makes it longer. */
const CHANGE = { timeout: 15_000 }

const chapter = (page) => page.locator('[data-work]')
const stopOf = (page, i) => page.locator('[data-tour-stop]').nth(i)
const star = (page, name) => page.getByRole('navigation', { name: 'Proyectos' }).getByRole('button', { name })

async function open(page, hash = '') {
  await page.goto('about:blank')
  await page.goto(START + hash)
  await expect(chapter(page)).toHaveAttribute('data-phase', /./, { timeout: 10_000 })
  await page.evaluate(() => document.fonts.ready)
  await expect(page.locator('html')).toHaveCSS('scroll-behavior', 'smooth')
}
/** Puts the page at a position of the journey, in stops, and waits until it is the one that is seen. */
async function goTo(page, position) {
  await page.evaluate(async (screens) => {
    const top = document.querySelector('[data-work]').getBoundingClientRect().top + window.scrollY
    window.scrollTo({ top: top + screens * innerHeight, behavior: 'instant' })
    for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame)
  }, 0.5 + position * 1.5)
  if (position % 1 !== REST && Math.abs((position % 1) - REST) > 0.001) return
  await isAt(page, Math.floor(position))
}
/** The project is open, and the page is at its rest. */
async function isAt(page, stop) {
  await expect(stopOf(page, stop)).toHaveAttribute('data-panel', 'ready', CHANGE)
  await expect(stopOf(page, stop).locator('[data-window]')).toHaveAttribute('data-state', 'open', CHANGE)
  await expect.poll(() => page.evaluate((screens) => {
    const top = document.querySelector('[data-work]').getBoundingClientRect().top
    return Math.abs(top + screens * innerHeight)
  }, 0.5 + (stop + REST) * 1.5), CHANGE).toBeLessThanOrEqual(2)
}
/** Notes each frame from now on. */
const record = (page) =>
  page.evaluate(() => {
    const [root, veil] = [document.querySelector('[data-work]'), document.querySelector('[data-tour-veil]')]
    const lines = [...root.querySelectorAll('.bar-line-on')]
    const head = root.querySelector('.bar-head')
    const stops = [...root.querySelectorAll('[data-tour-stop]')]
    window.frames = []
    const start = performance.now()
    window.recording = true
    requestAnimationFrame(function note() {
      if (!window.recording) return
      window.frames.push({
        at: performance.now() - start,
        y: window.scrollY,
        // How far the line is lit, in stops.
        lit: lines.reduce((sum, line) => sum + Number.parseFloat(line.style.strokeDasharray), 0),
        isHeadSeen: head.style.opacity === '1',
        out: stops.flatMap((stop, i) => (stop.querySelector('[data-window]').dataset.state === 'closed' ? [] : [i])),
        ready: stops.flatMap((stop, i) => (stop.dataset.panel === 'ready' ? [i] : [])),
        veil: Number(getComputedStyle(veil).opacity),
      })
      requestAnimationFrame(note)
    })
  })
const recorded = (page) => page.evaluate(() => ((window.recording = false), window.frames))
/** Where the page has been, without repeating. */
const placesOf = (frames) => frames.map(({ y }) => y).filter((y, i, all) => i === 0 || Math.abs(y - all[i - 1]) > 2)

test('the point of the bar goes along its line with the scroll, also where a project is read', async ({ page }) => {
  await open(page)
  const line = () =>
    page.locator('[data-net]').evaluate((net) => {
      const head = net.querySelector('.bar-head')
      const lines = [...net.querySelectorAll('.bar-line-on')]
      return {
        lit: lines.map((one) => (one.style.opacity === '1' ? Number.parseFloat(one.style.strokeDasharray) : 0)),
        // How far along each line the point is, if it is in it.
        along: head.style.opacity === '1' ? lines.map((one) => {
          const [x, from, to] = [head.getAttribute('cx'), one.getAttribute('x1'), one.getAttribute('x2')].map(Number)
          return (x - from) / (to - from)
        }).find((share) => share > 0 && share <= 1) : null,
      }
    })
  const near = (value) => expect.closeTo(value, 2)
  for (const [position, lit, along] of [
    [-0.2, [0, 0, 0, 0, 0], null],
    [REST, [REST, 0, 0, 0, 0], REST],
    [2.5, [1, 1, 0.5, 0, 0], 0.5],
    [2 + REST, [1, 1, REST, 0, 0], REST],
    // After the last star there is no line.
    [LAB + REST, [1, 1, 1, 1, 1], null],
    [6.2, [1, 1, 1, 1, 1], null],
  ]) {
    await goTo(page, position)
    await expect.poll(line, { message: `${position}` }).toEqual({ lit: lit.map(near), along: along === null ? null : near(along) })
  }
})

for (const [from, to, name] of [[0, 3, 'Pets'], [4, 1, 'DataInsight AI']]) {
  test(`in a change from ${from} to ${to} the point goes straight to the star, waits there, and goes on with the project`, async ({ page }) => {
    await open(page)
    await goTo(page, from + REST)
    await record(page)
    await star(page, name).click()
    await isAt(page, to)
    await expect.poll(() => page.evaluate(() => window.frames.at(-1).lit)).toBeCloseTo(to + REST, 2)
    const frames = await recorded(page)
    const lit = frames.map((frame) => frame.lit)
    // The page has changed its place once, and by then the point is at the star.
    const placed = frames.findIndex(({ y }) => Math.abs(y - frames[0].y) > 2)
    expect(placesOf(frames)).toHaveLength(2)
    expect(lit[placed]).toBeCloseTo(to, 1)
    const way = Math.sign(to - from)
    const before = lit.slice(0, placed)
    expect(before.every((one, i) => i === 0 || (one - before[i - 1]) * way >= -0.001), 'straight').toBe(true)
    // Little by little.
    expect(new Set(before.map((one) => one.toFixed(2))).size).toBeGreaterThan(5)
    const after = lit.slice(placed)
    expect(after.every((one, i) => i === 0 || one >= after[i - 1] - 0.001), 'never back').toBe(true)
  })
}
