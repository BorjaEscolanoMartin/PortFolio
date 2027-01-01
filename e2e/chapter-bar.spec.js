import { expect, test } from '@playwright/test'

// The bar on top of the journey, as in the approved design (docs/plans/rediseno-trabajo.md, block 2b):
// its measures, its small constellation, what it says, its controls and its entry.

const LIME = 'rgb(163, 230, 53)'
const DARK = 'rgb(10, 10, 11)'
/** How many technologies each project has, from projects.ts; the lab, those of its four. */
const TECHS = [10, 11, 7, 8, 5, 21]
/** Where each star is, in shares of the width and of the height. */
const PLACES = [[0, 0.52], [0.18, 0.38], [0.38, 0.54], [0.6, 0.39], [0.79, 0.52], [1, 0.38]]
const REST = 0.74
const clamp = (min, value, max) => Math.min(max, Math.max(min, value))
const letterOf = (width) => clamp(13, width * 0.007, 17)
/** What the bar says at each of these positions. */
const SAID = {
  es: [[-0.2, 'Stack y proyectos'], [REST, 'TuyTu Tech Web de una startup'], [0.95, 'DataInsight AI comparten TypeScript'], [1 + REST, 'Datos e informes con IA'], [2 + REST, 'IA sobre documentos'], [3 + REST, 'Aplicación full-stack'], [4 + REST, 'Power BI y Tableau'], [5 + REST, 'Cuatro experimentos'], [6.2, 'Recorrido completo']],
  en: [[-0.2, 'Stack and projects'], [REST, 'TuyTu Tech Startup website'], [0.95, 'DataInsight AI both use TypeScript'], [1 + REST, 'AI-powered data reports'], [2 + REST, 'AI for your documents'], [3 + REST, 'Full-stack app'], [4 + REST, 'Power BI & Tableau'], [5 + REST, 'Four experiments'], [6.2, 'Tour complete']],
}
const heightOf = (width) => clamp(72, width * 0.038, 96)

const bar = (page) => page.locator('.chapter-bar')
const net = (page) => bar(page).locator('[data-net]')
const stars = (page) => net(page).locator('.bar-star')
const said = (page) => page.locator('[data-where] > span')
const satellites = (page) => net(page).locator('.bar-satellites')

async function open(page, { width = 1280, height = 800, lang = 'es', paused = false } = {}) {
  await page.setViewportSize({ width, height })
  if (paused) await page.addInitScript(() => localStorage.setItem('portfolio-pause-animations', 'true'))
  await page.goto(`/PortFolio/?lang=${lang}`)
  await expect(page.locator('[data-work]')).toHaveAttribute('data-phase', /./)
  await page.evaluate(() => document.fonts.ready)
}
const goTo = (page, position) =>
  page.evaluate((screens) => {
    const top = document.querySelector('[data-work]').getBoundingClientRect().top + window.scrollY
    window.scrollTo({ top: top + screens * innerHeight, behavior: 'instant' })
  }, 0.5 + position * 1.5)
const css = (locator, name) => locator.evaluate((el, name) => getComputedStyle(el).getPropertyValue(name), name)

/** The farthest that a line, the dots around a star or the ring is from the stars that it goes with. */
const drawn = (page) =>
  net(page).evaluate((el) => {
    const origin = el.querySelector('svg').getBoundingClientRect()
    const scale = Number.parseFloat(getComputedStyle(el).fontSize) / 13
    const stars = [...el.querySelectorAll('.bar-star')].map((star) => {
      const { x, y, width, height } = star.getBoundingClientRect()
      return [x + width / 2 - origin.x, y + height / 2 - origin.y]
    })
    const far = []
    const from = (star, x, y) => far.push(Math.hypot(x - star[0], y - star[1]))
    for (const name of ['.bar-line', '.bar-line-on']) {
      for (const [i, line] of [...el.querySelectorAll(name)].entries()) {
        const [a, b] = [stars[i], stars[i + 1]]
        // Out of both stars.
        const gap = (11 * scale) / Math.hypot(b[0] - a[0], b[1] - a[1])
        const at = (share) => [a[0] + (b[0] - a[0]) * share, a[1] + (b[1] - a[1]) * share]
        from(at(gap), Number(line.getAttribute('x1')), Number(line.getAttribute('y1')))
        from(at(1 - gap), Number(line.getAttribute('x2')), Number(line.getAttribute('y2')))
      }
    }
    for (const [i, group] of [...el.querySelectorAll('.bar-satellites')].entries()) {
      const { e, f } = group.getScreenCTM()
      from(stars[i], e - origin.x, f - origin.y)
    }
    if (far.length !== 26) throw new Error(`${far.length} pieces`)
    return Math.max(...far)
  })

for (const [width, height] of [[1024, 600], [1280, 800], [1440, 800], [2560, 1271]]) {
  test(`the bar has the measures of the design, at ${width} px`, async ({ page }) => {
    await open(page, { width, height })
    await goTo(page, 1 + REST)
    const letter = letterOf(width)
    await expect(bar(page)).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
    await expect(bar(page)).toHaveCSS('border-block-width', '0px')
    const box = await bar(page).boundingBox()
    expect(box).toEqual({ x: 0, y: 0, width, height: expect.closeTo(heightOf(width), 1) })
    expect(Number.parseFloat(await css(bar(page), 'font-size'))).toBeCloseTo(letter, 1)
    expect((await bar(page).locator('.bar-home svg').boundingBox()).width).toBeCloseTo(letter * 2.3, 0)
    await expect(said(page)).toHaveCount(1)
    for (const [tag, size, weight, colour, family] of [
      ['b', 2.35, '900', LIME, /^"?Ryver Sans/],
      ['strong', 1.18, '700', 'rgb(236, 236, 230)', /^"?Ryver Sans/],
      ['small', 0.9, '400', 'rgb(162, 166, 152)', /^"?JetBrains Mono/],
    ]) {
      const text = said(page).locator(tag)
      expect(Number.parseFloat(await css(text, 'font-size')), tag).toBeCloseTo(letter * size, 1)
      expect([await css(text, 'font-weight'), await css(text, 'color')], tag).toEqual([weight, colour])
      expect(await css(text, 'font-family'), tag).toMatch(family)
    }
    // The stars, in their places and each one the bigger the more technologies it has.
    const room = await net(page).boundingBox()
    expect(room.width).toBeCloseTo(clamp(262, width * 0.3, 760), 0)
    expect(room.x + room.width / 2).toBeCloseTo(width / 2, 0)
    await expect(stars(page)).toHaveCount(6)
    for (const [i, [x, y]] of PLACES.entries()) {
      const star = await stars(page).nth(i).boundingBox()
      expect(Math.abs(star.x + star.width / 2 - (room.x + x * room.width)), `${i}`).toBeLessThanOrEqual(1.5)
      expect(Math.abs(star.y + star.height / 2 - (room.y + y * room.height)), `${i}`).toBeLessThanOrEqual(1.5)
      expect(star.width, `${i}`).toBeCloseTo(((6.5 + 0.2 * TECHS[i]) * letter) / 13, 1)
    }
    // Under its star, each number; and nothing goes out of the bar.
    for (const [i, number] of (await net(page).locator('.bar-number').all()).entries()) {
      const [one, star] = [await number.boundingBox(), await stars(page).nth(i).boundingBox()]
      expect(one.y, `${i}`).toBeGreaterThan(star.y + star.height)
      expect(Math.abs(one.x + one.width / 2 - star.x - star.width / 2), `${i}`).toBeLessThanOrEqual(1)
      expect(one.y + one.height, `${i}`).toBeLessThanOrEqual(box.height)
    }
    await expect(net(page).locator('.bar-dust circle')).toHaveCount(22)
    expect(await drawn(page)).toBeLessThanOrEqual(1.5)
  })
}

for (const [width, height] of [[1024, 600], [1440, 800], [2560, 1271]]) {
  test(`the small constellation keeps its distance from the top and from the titles, at ${width} px`, async ({ page }) => {
    await open(page, { width, height })
    for (const i of TECHS.keys()) {
      await goTo(page, i + REST)
      await expect(satellites(page).nth(i)).toHaveCSS('opacity', '1')
      // Wherever they are in their turn: the farthest that any of them gets from its star.
      const top = await satellites(page).nth(i).evaluate((group) => {
        const star = group.getScreenCTM()
        return Math.min(...[...group.querySelectorAll('circle')].map((dot) => star.f - Math.hypot(dot.cx.baseVal.value, dot.cy.baseVal.value) - dot.r.baseVal.value))
      })
      expect(top, `${i}`).toBeGreaterThanOrEqual(10)
    }
    await goTo(page, -0.2)
    await expect(page.locator('[data-work]')).toHaveAttribute('data-phase', 'before')
    const { under, toTitles } = await page.evaluate(() => {
      const box = (el) => el.getBoundingClientRect()
      const numbers = Math.max(...[...document.querySelectorAll('.bar-number')].map((el) => box(el).bottom))
      const titles = Math.min(...[...document.querySelectorAll('.galaxy-title')].map((el) => box(el).top))
      return { under: box(document.querySelector('.chapter-bar')).bottom - numbers, toTitles: titles - numbers }
    })
    expect(under).toBeGreaterThanOrEqual(0)
    expect(toTitles).toBeGreaterThanOrEqual(8)
  })
}

for (const lang of ['es', 'en']) {
  for (const width of [1024, 1280, 1440, 2560]) {
    test(`nothing in the bar touches anything else, at ${width} px (${lang})`, async ({ page }) => {
      await open(page, { width, height: 720, lang })
      for (const [position, words] of SAID[lang]) {
        await goTo(page, position)
        await expect(said(page).last()).toContainText(words)
        await expect(said(page)).toHaveCount(1)
        const { gaps, cut } = await bar(page).evaluate((el) => {
          const box = (one) => one.getBoundingClientRect()
          const text = Math.max(...[...el.querySelector('[data-where] > span').children].map((child) => {
            const range = document.createRange()
            range.selectNodeContents(child)
            return range.getBoundingClientRect().right
          }))
          const stars = [...el.querySelectorAll('.bar-star, .bar-satellites[data-open] circle')].map(box)
          const controls = [...el.querySelectorAll('.bar-controls > *')]
          return {
            gaps: [Math.min(...stars.map((one) => one.left)) - text, box(controls[0]).left - Math.max(...stars.map((one) => one.right))],
            cut: [el.querySelector('[data-where]').getBoundingClientRect().right - text, innerWidth - box(controls.at(-1)).right, ...controls.map((one) => one.clientWidth - one.scrollWidth)],
          }
        })
        for (const gap of gaps) expect(gap, `${position}`).toBeGreaterThanOrEqual(8)
        for (const room of cut) expect(room, `${position}`).toBeGreaterThanOrEqual(0)
      }
    })
  }
}

test('the stars, their lines and their dots go together when the window changes', async ({ page }) => {
  await open(page, { width: 1440 })
  await goTo(page, 1 + REST)
  await expect(stars(page)).toHaveCount(6)
  for (const width of [1100, 1920]) {
    await page.setViewportSize({ width, height: 800 })
    await expect.poll(() => drawn(page), { message: `${width}` }).toBeLessThanOrEqual(1.5)
    await expect.poll(async () => {
      const [room, last] = [await net(page).boundingBox(), await stars(page).last().boundingBox()]
      return Math.abs(last.x + last.width / 2 - room.x - room.width)
    }, { message: `${width}` }).toBeLessThanOrEqual(1.5)
    await expect(net(page).locator('svg')).toHaveCount(1)
  }
})

test('the ring opens around the star that is reached', async ({ page }) => {
  await open(page)
  for (const [position, at] of [[1 + REST, 1], [4 + REST, 4], [REST, 0]]) {
    await goTo(page, position)
    await expect(net(page).locator('button').nth(at)).toHaveAttribute('data-current')
    const far = await net(page).evaluate((el, at) => {
      const ring = el.querySelector('.bar-burst')
      const [origin, star] = [el.querySelector('svg'), el.querySelectorAll('.bar-star')[at]].map((one) => one.getBoundingClientRect())
      return Math.hypot(Number(ring.getAttribute('cx')) + origin.x - star.x - star.width / 2, Number(ring.getAttribute('cy')) + origin.y - star.y - star.height / 2)
    }, at)
    expect(far, `${position}`).toBeLessThanOrEqual(1.5)
  }
})

test('the line is lit up to the current star, and the stars already seen stay lit', async ({ page }) => {
  await open(page)
  const state = () =>
    net(page).evaluate((el) => ({
      seen: [...el.querySelectorAll('button')].map((button) => button.hasAttribute('data-seen')),
      current: [...el.querySelectorAll('button')].findIndex((button) => button.hasAttribute('data-current')),
      lit: [...el.querySelectorAll('.bar-line-on')].map((line) => (getComputedStyle(line).opacity === '1' ? Number.parseFloat(line.style.strokeDasharray) : 0)),
    }))
  for (const [position, at, seen] of [[-0.2, -1, 0], [2 + REST, 2, 2], [2.95, 3, 3], [5 + REST, 5, 5], [6.2, -1, 6]]) {
    await goTo(page, position)
    await expect.poll(state, { message: `${position}` }).toEqual({
      seen: PLACES.map((_, i) => i < seen),
      current: at,
      // The line to the next star, as far as the journey has gone.
      lit: [0, 1, 2, 3, 4].map((i) => expect.closeTo(clamp(0, position - i, 1), 2)),
    })
  }
  await goTo(page, 2 + REST)
  await expect(stars(page).nth(0)).toHaveCSS('background-color', LIME)
  await expect(stars(page).nth(4)).toHaveCSS('background-color', DARK)
  await expect(stars(page).nth(2)).toHaveCSS('box-shadow', /16px/)
  await expect(net(page).locator('.bar-number').nth(2)).toHaveCSS('color', LIME)
})

test('around the current star there is a dot for each technology, lit with the compilation', async ({ page }) => {
  await open(page)
  for (const [i, count] of TECHS.entries()) await expect(satellites(page).nth(i).locator('circle')).toHaveCount(count)
  const lit = (i) => satellites(page).nth(i).locator('circle[data-lit]').count()
  await goTo(page, 1.3)
  await expect(satellites(page).nth(1)).toHaveCSS('opacity', '1')
  await expect(satellites(page).nth(0)).toHaveCSS('opacity', '0')
  expect(await lit(1)).toBe(0)
  // Along the compilation, step by step: they are lit one after another, and stay so.
  const counts = await page.evaluate(async () => {
    const top = document.querySelector('[data-work]').getBoundingClientRect().top + window.scrollY
    const counts = []
    for (let at = 1.3; at <= 1.75; at += 0.01) {
      window.scrollTo({ top: top + (0.5 + at * 1.5) * innerHeight, behavior: 'instant' })
      for (let i = 0; i < 2; i++) await new Promise((done) => requestAnimationFrame(done))
      counts.push(document.querySelectorAll('.bar-satellites[data-open] circle[data-lit]').length)
    }
    return counts
  })
  expect(counts).toEqual([...counts].sort((a, b) => a - b))
  expect(new Set(counts).size).toBeGreaterThan(4)
  expect(counts.at(-1)).toBe(TECHS[1])
  // In two rings.
  const radii = await satellites(page).nth(1).locator('circle').evaluateAll((all) => all.map((one) => Math.hypot(one.getAttribute('cx'), one.getAttribute('cy'))))
  expect(radii[0]).toBeCloseTo(12, 1)
  expect(radii[1]).toBeCloseTo(14.5, 1)
})

test('those dots turn, only around the current star, and the pause stops them', async ({ page }) => {
  await open(page)
  await goTo(page, 1 + REST)
  const turning = () => net(page).locator('.bar-spin').evaluateAll((all) => all.map((one) => getComputedStyle(one).animationPlayState))
  const only = PLACES.map((_, i) => (i === 1 ? 'running' : 'paused'))
  await expect.poll(turning).toEqual(only)
  await expect(net(page).locator('.bar-spin').nth(1)).toHaveCSS('animation-duration', '24s')
  const pause = bar(page).getByRole('button', { name: 'Pausar animaciones' })
  await pause.click()
  await expect(pause).toHaveAttribute('aria-pressed', 'true')
  expect(await turning()).toEqual(PLACES.map(() => 'paused'))
  await pause.click()
  expect(await turning()).toEqual(only)
})

test('a star under the cursor, or with the focus, says its project; then the bar says again where it is', async ({ page }) => {
  await open(page)
  await goTo(page, REST)
  const where = page.locator('[data-where]')
  await expect(where).toHaveText('01 TuyTu Tech Web de una startup')
  const pets = net(page).getByRole('button', { name: 'Pets' })
  await pets.hover()
  await expect(where).toHaveText('04 Pets Aplicación full-stack')
  await page.mouse.move(640, 500)
  await expect(where).toHaveText('01 TuyTu Tech Web de una startup')
  await bar(page).locator('.bar-home').focus()
  await page.keyboard.press('Tab')
  await page.keyboard.press('Tab')
  await expect(net(page).getByRole('button', { name: 'DataInsight AI' })).toBeFocused()
  await expect(where).toHaveText('02 DataInsight AI Datos e informes con IA')
  await expect(where.locator('small')).toHaveCSS('color', 'rgb(162, 166, 152)')
})

test('the technology that leads to the next project is lime, and the main stack has its dot', async ({ page }) => {
  await open(page)
  await goTo(page, 0.95)
  await expect(said(page)).toHaveText(['02 DataInsight AI comparten TypeScript'])
  await expect(said(page).locator('em')).toHaveText('TypeScript')
  await expect(said(page).locator('em')).toHaveCSS('color', LIME)
  await goTo(page, -0.2)
  // Only it: the one before has rolled out.
  await expect(said(page)).toHaveText(['Stack y proyectos mi stack principal'])
  const dot = said(page).locator('small i')
  await expect(dot).toHaveCSS('background-color', LIME)
  await expect(dot).toHaveCSS('box-shadow', /3px/)
})

test('under the cursor, a lime block sweeps each control and its text goes dark', async ({ page }) => {
  await open(page)
  await goTo(page, REST)
  const controls = bar(page).locator('.bar-controls > *')
  await expect(controls).toHaveCount(3)
  for (const control of await controls.all()) {
    await page.mouse.move(640, 500)
    await expect(control).toHaveCSS('background-size', '0px 100%')
    await expect(control).toHaveCSS('transition-duration', '0.28s, 0.16s')
    await control.hover()
    await expect(control).toHaveCSS('background-size', '100% 100%')
    await expect(control).toHaveCSS('background-position', '0px 0px')
    await expect(control).toHaveCSS('background-image', `linear-gradient(${LIME}, ${LIME})`)
    await expect(control).toHaveCSS('color', DARK)
  }
})

test.describe('its entry', () => {
  /** Notes, frame by frame, how much of each piece there is. */
  const record = (page) =>
    page.addInitScript(() => {
      window.frames = []
      const opacity = (el) => (el ? Number(getComputedStyle(el).opacity) : null)
      const look = () => {
        const bar = document.querySelector('.chapter-bar')
        if (document.querySelector('[data-work][data-phase]') && bar?.querySelector('.bar-line')) {
          window.frames.push({
            at: performance.now(),
            stars: [...bar.querySelectorAll('.bar-star')].map(opacity),
            lines: [...bar.querySelectorAll('.bar-line')].map(opacity),
            controls: [...bar.querySelectorAll('.bar-controls > *')].map(opacity),
            tech: opacity(document.querySelector('[data-constellation] [data-tech]')),
            mark: Number(getComputedStyle(bar.querySelector('.bar-home path')).fillOpacity),
          })
        }
        requestAnimationFrame(look)
      }
      look()
    })
  const whole = { stars: Array(6).fill(1), lines: Array(5).fill(1), controls: [1, 1, 1], mark: 1 }
  const last = (page) => page.evaluate(() => {
    const { stars, lines, controls, mark } = window.frames.at(-1) ?? {}
    return { stars, lines, controls, mark }
  })
  /** When a value of the frames is first seen, in milliseconds. */
  const seenAt = (frames, value) => frames.find((frame) => value(frame) > 0.02)?.at ?? NaN

  test('goes with the one of the constellation: mark and stars, then the line, then the controls; once', async ({ page }) => {
    await record(page)
    await open(page)
    await page.waitForTimeout(500)
    // Nothing yet: the chapter is not on the screen.
    expect(await last(page)).toEqual({ stars: Array(6).fill(0), lines: Array(5).fill(0), controls: [0, 0, 0], mark: 0 })
    await page.evaluate(() => (window.frames = []))
    await goTo(page, -0.3)
    await expect.poll(() => last(page), { timeout: 10_000 }).toEqual(whole)
    const frames = await page.evaluate(() => window.frames)
    const [first, sixth] = [seenAt(frames, ({ stars }) => stars[0]), seenAt(frames, ({ stars }) => stars[5])]
    const [line, control] = [seenAt(frames, ({ lines }) => lines[0]), seenAt(frames, ({ controls }) => controls[0])]
    expect(sixth - first).toBeGreaterThan(250)
    expect(line).toBeGreaterThan(sixth - 60)
    // 700 ms after the first star; never before the line, though a slow frame can show both.
    expect(control - first).toBeGreaterThan(350)
    expect(control).toBeGreaterThanOrEqual(line)
    // At the same time as the constellation's.
    expect(Math.abs(first - seenAt(frames, ({ tech }) => tech))).toBeLessThan(700)
    // It leaves nothing written behind, and is not seen again.
    const left = await bar(page).locator('.bar-star, .bar-number, .bar-controls > *, .bar-home path').evaluateAll((all) => all.map((el) => el.getAttribute('style') ?? ''))
    expect(left.filter(Boolean)).toEqual([])
    await page.evaluate(() => { window.scrollTo({ top: 0, behavior: 'instant' }); window.frames = [] })
    await goTo(page, -0.3)
    await page.waitForTimeout(600)
    expect(await page.evaluate(() => window.frames.every(({ stars, controls }) => [...stars, ...controls].every((one) => one === 1)))).toBe(true)
  })

  test('is not seen with the animations paused', async ({ page }) => {
    await record(page)
    await open(page, { paused: true })
    expect(await last(page)).toEqual(whole)
  })

  test('ends at once when the animations are paused half way', async ({ page }) => {
    await open(page)
    await expect(bar(page).locator('.bar-star, .bar-line, .bar-controls > *')).toHaveCount(14)
    await goTo(page, -0.3)
    const { before, after } = await page.evaluate(async () => {
      const bar = document.querySelector('.chapter-bar')
      const shown = () => [...bar.querySelectorAll('.bar-star, .bar-line, .bar-controls > *')].map((el) => Number(getComputedStyle(el).opacity))
      const frame = () => new Promise((done) => requestAnimationFrame(done))
      while (shown()[0] === 0) await frame()
      const before = shown()
      bar.querySelector('.bar-pause').click()
      await frame()
      await frame()
      return { before, after: shown() }
    })
    expect(before).toContain(0)
    expect(after).toEqual(Array(14).fill(1))
  })

  test('ends at once at the first project', async ({ page }) => {
    await record(page)
    await open(page)
    await goTo(page, 0.3)
    await expect(net(page).locator('button').first()).toHaveAttribute('data-current')
    await page.waitForTimeout(100)
    expect(await last(page)).toEqual(whole)
  })
})

// The keyboard gets to the bar before the constellation is in view, which is what starts the entry.
for (const [width, share] of [[1280, null], [1280, 0.85], [900, 0.85], [390, 0.85]]) {
  test(`the keyboard never lands on a control that its entry still hides, at ${width} px${share ? ', with the chapter peeping out' : ''}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    await page.goto('/PortFolio/?lang=es')
    await expect(bar(page).locator('.bar-pause')).toHaveCSS('opacity', '0')
    await page.evaluate(() => document.fonts.ready)
    await page.evaluate((share) => {
      const chapter = document.querySelector('[data-work]')
      if (share) window.scrollTo({ top: chapter.getBoundingClientRect().top + window.scrollY - innerHeight * share, behavior: 'instant' })
      const before = [...document.querySelectorAll('a[href], button')].filter((el) => el.checkVisibility() && el.compareDocumentPosition(chapter) & Node.DOCUMENT_POSITION_FOLLOWING)
      before.at(-1).focus({ preventScroll: true })
    }, share)
    await page.keyboard.press('Tab')
    // Read once: the page moves little by little to show the focus, and the entry could start on the way.
    const seen = await bar(page).evaluate((el) => ({
      focus: el.contains(document.activeElement),
      opacity: [...el.querySelectorAll('.bar-controls > *, [data-where]')].map((one) => getComputedStyle(one).opacity),
    }))
    expect(seen).toEqual({ focus: true, opacity: ['1', '1', '1', '1'] })
  })
}

test('with reduced motion the block under the cursor does not sweep', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/PortFolio/?lang=es')
  await expect(bar(page).locator('.bar-controls > *')).toHaveCount(3)
  for (const control of await bar(page).locator('.bar-controls > *').all()) await expect(control).toHaveCSS('transition-duration', '0s')
})

test('out of the journey the bar has only the next chapter and the pause, for the keyboard', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/PortFolio/?lang=es')
  await expect(page.locator('[data-work]')).toHaveAttribute('data-mode', 'flow')
  const leave = bar(page).getByRole('link', { name: 'Trayectoria' })
  await expect(leave).toHaveCount(1)
  await leave.focus()
  const seen = await bar(page).locator('a, button, p, nav').evaluateAll((all) => all.filter((el) => el.checkVisibility()).map((el) => el.getAttribute('aria-label') ?? el.textContent.trim()))
  expect(seen).toEqual(['Trayectoria', 'Pausar animaciones'])
  await expect(bar(page)).toHaveCSS('background-color', DARK)
  for (const one of await bar(page).locator('.bar-controls > :is(a, .bar-pause)').all()) expect((await one.boundingBox()).height).toBeGreaterThanOrEqual(24)
})
