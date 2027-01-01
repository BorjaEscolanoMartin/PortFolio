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
const scrollY = (page) => page.evaluate(() => window.scrollY)
const topOf = (page, id) => page.locator(`#${id}`).evaluate((el) => Math.abs(Math.round(el.getBoundingClientRect().top)))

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

test('with the mouse, a window of the constellation opens its project by steps, and no other one', async ({ page }) => {
  await open(page)
  await goTo(page, -0.2)
  await expect.poll(() => page.locator('.window[style*="opacity"]').count(), { timeout: 10_000 }).toBe(0)
  await record(page)
  await page.locator('[data-project="pets"]').click()
  await isAt(page, 3)
  const frames = await recorded(page)
  expect(placesOf(frames)).toHaveLength(2)
  expect([...new Set(frames.flatMap(({ out }) => out))]).toEqual([3])
  expect(Math.max(...frames.map(({ veil }) => veil))).toBe(0)
  // From the constellation there is nothing to close: 0.74 s of wait and 3.16 s to open.
  expect(frames.find(({ ready }) => ready.includes(3)).at).toBeGreaterThan(2500)
})

test('with Enter it is the jump of the focus that takes there, at once, with the focus in sight', async ({ page }) => {
  await open(page)
  for (const [slug, stop, name] of [['pets', 3, 'Código de Pets'], ['yolo', LAB, 'YOLO']]) {
    await goTo(page, -0.2)
    await expect.poll(() => page.locator('.window[style*="opacity"]').count(), { timeout: 10_000 }).toBe(0)
    await page.locator(`[data-project="${slug}"]`).focus()
    await record(page)
    await page.keyboard.press('Enter')
    await isAt(page, stop)
    // A change under way would go on from here.
    await page.waitForTimeout(1500)
    const frames = await recorded(page)
    expect(frames.find(({ ready }) => ready.includes(stop)).at, slug).toBeLessThan(1500)
    expect(placesOf(frames), slug).toHaveLength(2)
    expect([...new Set(frames.flatMap(({ out }) => out))], slug).toEqual([stop])
    // Its veil has come and gone.
    expect(Math.max(...frames.map(({ veil }) => veil)), slug).toBeGreaterThan(0.5)
    expect(frames.at(-1).veil, slug).toBe(0)
    const focused = stopOf(page, stop).getByRole('link', { name, exact: true })
    await expect(focused).toBeFocused()
    await expect(focused).toBeInViewport({ ratio: 1 })
    await expect(stopOf(page, stop).locator('[data-tour-panel]')).toHaveCSS('opacity', '1')
    await isAt(page, stop)
  }
})

// Going to a stop by its address is still at once (showStop), but what is seen goes after the page.
for (const [what, from, hash, stop] of [
  ['the next project', 2, 'pets', 3],
  ['a far one', 0, 'cuadros-de-mando', 4],
  ['the lab, from the project before it', 4, 'laboratorio', LAB],
  ['the lab, from the first one', 0, 'laboratorio', LAB],
]) {
  test(`the address of ${what} gets there well before giving up`, async ({ page }) => {
    await open(page)
    await goTo(page, from + REST)
    const ms = await page.evaluate(async ([hash, stop]) => {
      const el = document.querySelectorAll('[data-tour-stop]')[stop]
      const start = performance.now()
      location.hash = `#/proyectos/${hash}`
      const isThere = () => el.dataset.panel === 'ready' && el.querySelector('[data-window]').dataset.state === 'open'
      while (!isThere()) {
        if (performance.now() - start > 5000) break
        await new Promise(requestAnimationFrame)
      }
      return performance.now() - start
    }, [hash, stop])
    console.log(`showStop ${what}: ${Math.round(ms)} ms`)
    expect(ms).toBeLessThan(2000)
    await isAt(page, stop)
  })
}

// The links out of the chapter go at once, whatever is moving the page: theirs is the last word.
for (const [when, wait] of [['while the project closes', 300], ['while the other one opens', 2000]]) {
  for (const [link, id] of [['header a[href="#contacto"]', 'contacto'], ['#inicio a[href="#contacto"]', 'contacto'], ['header a[href="#experiencia"]', 'experiencia']]) {
    test(`a link outside (${link}) goes at once to its section ${when}`, async ({ page }) => {
      await open(page)
      await goTo(page, 1 + REST)
      await star(page, 'Cuadros de mando').click()
      await page.waitForTimeout(wait)
      await record(page)
      // They are out of sight: as the keyboard, without moving the page to them.
      await page.locator(link).first().evaluate((el) => el.click())
      await expect.poll(() => topOf(page, id)).toBeLessThanOrEqual(1)
      // The change would have ended by now.
      await page.waitForTimeout(3500)
      const frames = await recorded(page)
      const end = await scrollY(page)
      expect(await topOf(page, id)).toBeLessThanOrEqual(1)
      expect(placesOf(frames).slice(1).filter((y) => Math.abs(y - end) > 200)).toEqual([])
      expect(new URL(page.url()).hash).toBe(`#${id}`)
      await expect(page.locator('html')).toHaveCSS('scroll-behavior', 'smooth')
    })
  }
}

// The effect itself moves the page little by little here, and for that it writes the behaviour of the scroll.
test('a link outside, pressed while the page is being moved, leaves the page moving little by little for the rest', async ({ page }) => {
  await open(page)
  await goTo(page, 1.3)
  await star(page, 'DataInsight AI').click()
  await expect(page.locator('html')).toHaveCSS('scroll-behavior', 'auto')
  await page.locator('header a[href="#contacto"]').first().evaluate((el) => el.click())
  await expect.poll(() => topOf(page, 'contacto')).toBeLessThanOrEqual(1)
  // Once the jump is over, and not before.
  await page.waitForTimeout(1500)
  await expect(page.locator('html')).toHaveCSS('scroll-behavior', 'smooth')
})

// The chapter's own links out of it: in the journey the effect follows them, and pageMoves.js keeps out.
const LEAVING = [
  ['Trayectoria', 'experiencia', 2],
  ['BEM_DEV, volver al inicio', 'inicio', 2],
]
for (const [name, id, stop] of LEAVING) {
  test(`"${name}" closes the project first, and then the page goes to its destination little by little`, async ({ page }) => {
    await open(page)
    await goTo(page, stop + REST)
    await record(page)
    await chapter(page).getByRole('link', { name }).click()
    await expect.poll(() => topOf(page, id), CHANGE).toBeLessThanOrEqual(1)
    await expect(page).toHaveURL(new RegExp(`#${id}$`))
    const frames = await recorded(page)
    const [start, end] = [frames[0].y, await scrollY(page)]
    const moved = frames.findIndex(({ y }) => Math.abs(y - start) > 2)
    // Nobody has taken the page away with the project still open: it was open, and then it closed.
    expect(frames[0].out).toEqual([stop])
    expect(frames[moved].at).toBeGreaterThan(900)
    expect([...new Set(frames.slice(moved).flatMap(({ out }) => out))]).toEqual([])
    // Once to the end of the journey, out of sight; from there, with many places on the way and never back.
    const places = placesOf(frames).slice(1)
    expect(places.length).toBeGreaterThan(8)
    const way = Math.sign(end - start)
    expect(places.every((y, i) => i === 0 || (y - places[i - 1]) * way > 0)).toBe(true)
    expect(Math.max(...frames.map(({ veil }) => veil))).toBe(0)
    await expect(page.locator('html')).toHaveCSS('scroll-behavior', 'smooth')
  })
}

test('a link outside, pressed on the way out of the chapter, goes at once to its own section', async ({ page }) => {
  await open(page)
  await goTo(page, -0.2)
  await chapter(page).getByRole('link', { name: 'BEM_DEV' }).click()
  await page.waitForTimeout(400)
  await page.locator('header a[href="#contacto"]').first().evaluate((el) => el.click())
  await expect.poll(() => topOf(page, 'contacto')).toBeLessThanOrEqual(1)
  await page.waitForTimeout(1500)
  expect(await topOf(page, 'contacto')).toBeLessThanOrEqual(1)
  await expect(page).toHaveURL(/#contacto$/)
  await expect(page.locator('html')).toHaveCSS('scroll-behavior', 'smooth')
})
