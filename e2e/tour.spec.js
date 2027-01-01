import { expect, test } from '@playwright/test'

// The pinned journey of the work chapter, put together in the page: what loads late, where the page
// ends up and what each stop shows. The effects themselves are tested in lab-efectos.

const NAMES = {
  es: ['TuyTu Tech', 'DataInsight AI', 'Chatbot RAG', 'Pets', 'Cuadros de mando', 'Laboratorio'],
  en: ['TuyTu Tech', 'DataInsight AI', 'RAG Chatbot', 'Pets', 'Sales Dashboards', 'Lab'],
}
/** What each project is, under its name in the bar. */
const KINDS = {
  es: ['Web de una startup', 'Datos e informes con IA', 'IA sobre documentos', 'Aplicación full-stack', 'Power BI y Tableau', 'Cuatro experimentos'],
  en: ['Startup website', 'AI-powered data reports', 'AI for your documents', 'Full-stack app', 'Power BI & Tableau', 'Four experiments'],
}
const NUMBERS = ['01', '02', '03', '04', '05', 'LAB']
/** What each stop leaves lit at its rest: in the lab, the last of its projects. */
const LIT = ['tuytu-tech', 'data-insight-ai', 'chatbot-rag', 'pets', 'cuadros-de-mando', 'iris-ml']
/** Where a stop is read, as in tour-position.ts. */
const REST = 0.74
const MODULE = '**/assets/workEffects-*.js'

let errors
test.beforeEach(async ({ page }) => {
  errors = []
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
})
test.afterEach(() => {
  expect(errors, 'console errors').toEqual([])
})

const chapter = (page) => page.locator('[data-work]')
const stopOf = (page, i) => page.locator('[data-tour-stop]').nth(i)
const scrollY = (page) => page.evaluate(() => window.scrollY)
const pageHeight = (page) => page.evaluate(() => document.documentElement.scrollHeight)

/** The effects have started: the journey says its phase. */
const waitForTour = (page) => expect(chapter(page)).toHaveAttribute('data-phase', /./, { timeout: 10_000 })

async function open(page, { lang = 'es', hash = '' } = {}) {
  await page.goto(`/PortFolio/?lang=${lang}${hash}`)
  await waitForTour(page)
}

/** Scrolls at once to a position of the journey, in stops, and waits until it has been drawn. */
async function goTo(page, position) {
  await page.evaluate((screens) => {
    const top = document.querySelector('[data-work]').getBoundingClientRect().top + window.scrollY
    window.scrollTo({ top: top + screens * innerHeight, behavior: 'instant' })
    return new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
  }, 0.5 + position * 1.5)
}

/** Keeps the effects' module waiting until the function that it returns is called. */
async function holdModule(page) {
  let release
  const held = new Promise((resolve) => (release = resolve))
  await page.route(MODULE, async (route) => {
    await held
    await route.continue()
  })
  return release
}

test.describe('while the effects have not arrived', () => {
  test('the page already has its height, and shows nothing that does not work yet', async ({ page }) => {
    const release = await holdModule(page)
    await page.goto('/PortFolio/?lang=es')
    await expect(chapter(page)).toHaveAttribute('data-mode', 'tour')
    const before = await pageHeight(page)
    // Half a screen before and after six stops of a screen and a half, and the one that is seen.
    expect(await chapter(page).evaluate((el) => el.offsetHeight / innerHeight)).toBe(11)
    await page.locator('#proyectos').evaluate((el) => el.scrollIntoView({ behavior: 'instant' }))
    await expect(page.locator('[data-tech="react"]')).toBeVisible()
    for (const window of await page.locator('[data-window]').all()) await expect(window).toBeHidden()
    await expect(page.getByRole('navigation', { name: 'Proyectos' })).toBeHidden()
    await expect(page.getByText('Stack', { exact: true })).toHaveCount(1)
    await expect(page.getByText('Stack', { exact: true })).toBeHidden()
    release()
    await waitForTour(page)
    expect(await pageHeight(page)).toBe(before)
    await expect(page.getByRole('navigation', { name: 'Proyectos' })).toBeVisible()
  })

  test('a section below keeps its place on the screen when they arrive', async ({ page }) => {
    const release = await holdModule(page)
    await page.goto('/PortFolio/?lang=es#contacto')
    await expect(page.locator('#contacto')).toBeInViewport()
    const top = () => page.locator('#contacto').evaluate((el) => el.getBoundingClientRect().top)
    const before = await top()
    release()
    await waitForTour(page)
    expect(Math.abs((await top()) - before)).toBeLessThanOrEqual(1)
  })

  test('a reload in the middle of the journey comes back to the same stop', async ({ page }) => {
    await open(page)
    await goTo(page, 2 + REST)
    await expect(stopOf(page, 2)).toHaveAttribute('data-panel', 'ready')
    const before = await scrollY(page)
    // The browser writes the place in its history a moment later.
    await page.waitForTimeout(500)
    const release = await holdModule(page)
    await page.reload()
    await expect.poll(() => scrollY(page)).toBe(before)
    release()
    await waitForTour(page)
    expect(await scrollY(page)).toBe(before)
    await expect(stopOf(page, 2)).toHaveAttribute('data-panel', 'ready')
  })

  test('they wait for a movement under way: "Trabajo", pressed just before, ends in the chapter', async ({ page }) => {
    const release = await holdModule(page)
    await page.goto('/PortFolio/?lang=es')
    await page.waitForLoadState('load')
    await page.locator('header').getByRole('link', { name: 'Trabajo' }).click()
    release()
    await waitForTour(page)
    await expect.poll(() => chapter(page).evaluate((el) => Math.abs(el.getBoundingClientRect().top))).toBeLessThanOrEqual(1)
  })

  for (const [width, height] of [[900, 800], [1280, 599]]) test(`a window that becomes small gives the room back, at ${width}×${height}`, async ({ page }) => {
    const release = await holdModule(page)
    await page.goto('/PortFolio/?lang=es')
    await expect(chapter(page)).toHaveAttribute('data-mode', 'tour')
    await page.setViewportSize({ width, height })
    await expect(chapter(page)).not.toHaveAttribute('data-mode', 'tour')
    for (const window of await page.locator('[data-window]').all()) await expect(window).toBeVisible()
    release()
    await expect(chapter(page)).toHaveAttribute('data-mode', 'flow')
  })

  test('if they never arrive, every project is shown, one after another', async ({ page }) => {
    await page.route(MODULE, (route) => route.abort())
    await page.goto('/PortFolio/?lang=es')
    await expect(chapter(page)).not.toHaveAttribute('data-mode', /./)
    for (const [i, name] of NAMES.es.entries()) {
      await expect(stopOf(page, i).getByRole('heading', { name })).toBeVisible()
      await expect(stopOf(page, i).locator('[data-window]')).toBeVisible()
    }
    // The browser says that the file did not load; nothing else.
    expect(errors.filter((error) => !error.includes('net::ERR_FAILED'))).toEqual([])
    errors = []
  })
})

test('with reduced motion, or on a small screen, there is no journey', async ({ page }) => {
  await page.setViewportSize({ width: 1023, height: 800 })
  await page.goto('/PortFolio/?lang=es')
  await expect(chapter(page)).toHaveAttribute('data-mode', 'flow')
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.reload()
  await expect(chapter(page)).toHaveAttribute('data-mode', 'flow')
  await expect(stopOf(page, 5).locator('[data-window]')).toBeVisible()
})

for (const lang of ['es', 'en']) {
  test(`at the rest of each stop, its window is open and compiled, with its panel, its project and its name in the bar (${lang})`, async ({ page }) => {
    await open(page, { lang })
    for (const [i, name] of NAMES[lang].entries()) {
      await goTo(page, i + REST)
      const stop = stopOf(page, i)
      await expect(stop).toHaveAttribute('data-panel', 'ready')
      await expect(stop.locator('[data-window]')).toHaveAttribute('data-state', 'open')
      const shots = stop.locator('[data-code]')
      await expect(shots).toHaveCount(i === 5 ? 4 : 1)
      for (const shot of await shots.all()) {
        // The code has been drawn: without its canvas, the capture would be there from the start.
        await expect(shot.locator('canvas')).toHaveCount(1)
        await expect(shot).toHaveAttribute('data-state', 'compiled')
      }
      await expect(stop.getByRole('heading', { name })).toBeInViewport()
      await expect(page.locator('[data-where]')).toHaveText(`${NUMBERS[i]} ${name} ${KINDS[lang][i]}`)
      await expect(page.locator('[data-constellation]')).toHaveAttribute('data-selection', `project:${LIT[i]}`)
      // The scene stays pinned: an ancestor with overflow would take that away.
      expect(await page.locator('[data-tour-stage]').evaluate((el) => el.getBoundingClientRect().top)).toBe(0)
    }
  })
}

for (const [lang, start, next, last, end] of [
  ['es', 'Stack y proyectos mi stack principal', '02 DataInsight AI comparten TypeScript', '05 Cuadros de mando Power BI y Tableau', 'Recorrido completo mi stack principal'],
  ['en', 'Stack and projects my main stack', '02 DataInsight AI both use TypeScript', '05 Sales Dashboards Power BI & Tableau', 'Tour complete my main stack'],
]) {
  test(`the bar says where the journey is, and lights the technology that leads to the next one (${lang})`, async ({ page }) => {
    await open(page, { lang })
    const where = page.locator('[data-where]')
    const stars = page.locator('[data-constellation]')
    await goTo(page, -0.2)
    await expect(where).toHaveText(start)
    await expect(stars).not.toHaveAttribute('data-selection')
    await goTo(page, 0.95)
    await expect(where).toHaveText(next)
    await expect(stars).toHaveAttribute('data-selection', 'tech:typescript')
    // Without a shared technology, the project that is left goes on.
    await goTo(page, 3.95)
    await expect(where).toHaveText(last)
    await expect(stars).toHaveAttribute('data-selection', 'project:pets')
    await goTo(page, 6.2)
    await expect(where).toHaveText(end)
    await expect(stars).not.toHaveAttribute('data-selection')
    await expect(page.locator('.window-check').first()).toBeVisible()
  })
}

test('the title of a panel is uncovered with it, the first time only', async ({ page }) => {
  await open(page)
  const covers = stopOf(page, 0).locator('h3 [data-block-reveal-cover]')
  await goTo(page, 0.1)
  await expect(covers).toHaveCount(1)
  await goTo(page, 0.5)
  await expect(covers).toHaveCount(0)
  await goTo(page, 0.1)
  await goTo(page, 0.5)
  await expect(covers).toHaveCount(0)
})

test('the stars of the bar take to a stop, and "Stack" to the end', async ({ page }) => {
  await open(page)
  await goTo(page, 0.1)
  const net = page.getByRole('navigation', { name: 'Proyectos' })
  await expect(net.getByRole('button')).toHaveCount(6)
  await net.getByRole('button', { name: 'Pets' }).click()
  // A change of project takes 4.3 s.
  await expect(stopOf(page, 3)).toHaveAttribute('data-panel', 'ready', { timeout: 15_000 })
  await expect(net.getByRole('button', { name: 'Pets' })).toHaveAttribute('aria-current', 'step')
  await expect(page.getByRole('button', { name: 'Stack', exact: true })).toHaveCount(1)
  await page.getByRole('button', { name: 'Stack', exact: true }).click()
  // The cursor is no longer over a star, whose name the bar would say.
  await expect(page.locator('[data-where]')).toHaveText('Recorrido completo mi stack principal')
})

test('the bar is whole on top of the screen during the journey, without the keyboard', async ({ page }) => {
  await open(page)
  for (const position of [-0.2, 0.3, 3 + REST, 6.2]) {
    await goTo(page, position)
    await expect(page.locator('[data-where]')).toBeInViewport({ ratio: 1 })
    await expect(page.getByRole('button', { name: 'Stack', exact: true })).toBeInViewport({ ratio: 1 })
    await expect(chapter(page).getByRole('link', { name: 'Trayectoria' })).toBeInViewport({ ratio: 1 })
    await expect(chapter(page).getByRole('button', { name: 'Pausar animaciones' })).toBeInViewport({ ratio: 1 })
    expect((await page.locator('.chapter-bar').boundingBox()).y).toBe(0)
  }
})

test('"Trayectoria", in the chapter, arrives also when it is pressed while the page still moves to show it', async ({ page }) => {
  // Twelve jumps on a slowed processor: with the whole suite they take longer than the usual limit.
  test.slow()
  await page.setViewportSize({ width: 900, height: 800 })
  await page.goto('/PortFolio/?lang=es')
  await expect(chapter(page)).toHaveAttribute('data-mode', 'flow')
  await page.waitForFunction(() => document.documentElement.classList.contains('smooth-scroll'))
  const skip = chapter(page).getByRole('link', { name: 'Trayectoria' })
  await expect(skip).toHaveCount(1)
  const client = await page.context().newCDPSession(page)
  await client.send('Emulation.setCPUThrottlingRate', { rate: 4 })
  // The jump was lost only sometimes.
  for (let time = 0; time < 12; time++) {
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))
    await skip.focus()
    await page.keyboard.press('Enter')
    await page.waitForTimeout(700)
    expect(await page.locator('#experiencia').evaluate((el) => Math.abs(el.getBoundingClientRect().top)), `time ${time + 1}`).toBeLessThanOrEqual(1)
    // The jump has ended, so that the next one starts anew.
    await expect(page.locator('html')).not.toHaveAttribute('style', /scroll-behavior/)
    await page.evaluate(() => document.activeElement.blur())
  }
})

/**
 * Notes where the page goes from the click on: to press a link, the test may move the page to it.
 */
const recordJump = (page) =>
  page.evaluate(() => {
    window.places = []
    const note = () => window.places.push(Math.round(window.scrollY))
    addEventListener('click', () => addEventListener('scroll', note), { capture: true, once: true })
  })

test('in flow too, a link that crosses the chapter goes there at once', async ({ page }) => {
  await page.setViewportSize({ width: 900, height: 800 })
  await page.goto('/PortFolio/?lang=es')
  await expect(chapter(page)).toHaveAttribute('data-mode', 'flow')
  await page.waitForLoadState('load')
  await recordJump(page)
  await page.locator('header').getByRole('link', { name: 'Contacto' }).click()
  await expect(page.locator('#contacto')).toBeInViewport()
  await page.waitForTimeout(300)
  const end = await scrollY(page)
  expect((await page.evaluate(() => window.places)).filter((place) => Math.abs(place - end) > 200)).toEqual([])
})

/** The links that would pass over the six stops. */
const CROSSING = [
  ['the header', (page) => page.locator('header').getByRole('link', { name: 'Trayectoria' }), 'experiencia'],
  ['the header', (page) => page.locator('header').getByRole('link', { name: 'Contacto' }), 'contacto'],
  ['the hero', (page) => page.locator('#inicio a[href="#contacto"]'), 'contacto'],
]
for (const [from, link, id] of CROSSING) {
  test(`the link of ${from} to #${id} goes there at once, without passing over the stops`, async ({ page }) => {
    await open(page)
    await expect(page.locator('html')).toHaveCSS('scroll-behavior', 'smooth')
    await expect(link(page)).toHaveCount(1)
    // What the test itself moves, to press the link, is not part of the jump.
    await link(page).scrollIntoViewIfNeeded()
    await page.evaluate(async () => {
      const frame = () => new Promise((done) => requestAnimationFrame(done))
      for (let last = NaN, same = 0; same < 10; last = scrollY) {
        await frame()
        same = scrollY === last ? same + 1 : 0
      }
    })
    await recordJump(page)
    await link(page).click()
    await expect(page.locator(`#${id}`)).toBeInViewport()
    await page.waitForTimeout(300)
    const end = await scrollY(page)
    expect(await page.evaluate(() => window.places.length)).toBeGreaterThan(0)
    // It can settle a little at the end, but never be on the way.
    expect((await page.evaluate(() => window.places)).filter((place) => Math.abs(place - end) > 200)).toEqual([])
    expect(new URL(page.url()).hash).toBe(`#${id}`)
    // Only that jump: the page goes on moving little by little for the rest.
    await expect(page.locator('html')).toHaveCSS('scroll-behavior', 'smooth')
  })
}

test('the link of the chapter to #experiencia, with nothing to close, goes there little by little, without passing over the stops', async ({ page }) => {
  await open(page)
  await goTo(page, 0.1)
  await expect(page.locator('html')).toHaveCSS('scroll-behavior', 'smooth')
  const link = chapter(page).getByRole('link', { name: 'Trayectoria' })
  await expect(link).toHaveCount(1)
  await recordJump(page)
  // Where the scene is no longer pinned.
  const end = await chapter(page).evaluate((el) => el.getBoundingClientRect().bottom + window.scrollY - innerHeight)
  await link.click()
  await expect.poll(() => page.locator('#experiencia').evaluate((el) => Math.abs(el.getBoundingClientRect().top))).toBeLessThanOrEqual(1)
  const places = await page.evaluate(() => window.places)
  expect(new Set(places).size).toBeGreaterThan(3)
  expect(places).toEqual([...places].sort((a, b) => a - b))
  // From the first one on, after the last stop.
  expect(places[0]).toBeGreaterThanOrEqual(Math.floor(end) - 1)
  expect(new URL(page.url()).hash).toBe('#experiencia')
  await expect(page.locator('html')).toHaveCSS('scroll-behavior', 'smooth')
})

test('the captures wait to be prepared until the page moves', async ({ page }) => {
  await open(page)
  const canvases = page.locator('[data-window] canvas')
  // The first moments are for the entry of the hero.
  await page.waitForTimeout(1000)
  await expect(canvases).toHaveCount(0)
  await page.mouse.wheel(0, 200)
  await expect(canvases).toHaveCount(9, { timeout: 15_000 })
})

test.describe('in flow, the captures', () => {
  const shots = (page) => page.locator('[data-window] [data-code]')
  /** Notes the states that each capture goes through. */
  const recordStates = (page) =>
    page.addInitScript(() => {
      window.states = {}
      new MutationObserver((changes) => {
        for (const { target } of changes) {
          if (!target.dataset?.code) continue
          ;(window.states[target.dataset.code] ??= []).push(target.dataset.state)
        }
      }).observe(document, { subtree: true, attributes: true, attributeFilter: ['data-state'] })
    })

  test('compile when they come into view, once', async ({ page }) => {
    await recordStates(page)
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/PortFolio/?lang=es')
    await expect(chapter(page)).toHaveAttribute('data-mode', 'flow')
    const first = shots(page).first()
    // Near first, for its lazy image to load and be covered with code; one jumped to before that
    // is left as it is.
    await first.evaluate((el) => window.scrollBy({ top: el.getBoundingClientRect().top - innerHeight * 1.3, behavior: 'instant' }))
    await expect(first.locator('canvas')).toBeAttached()
    await first.evaluate((el) => el.scrollIntoView({ behavior: 'instant', block: 'center' }))
    await expect(first).toHaveAttribute('data-state', 'compiled', { timeout: 10_000 })
    const said = () => page.evaluate(() => window.states.Tuytu)
    expect(await said()).toContain('compiling')
    const before = (await said()).length
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))
    await first.evaluate((el) => el.scrollIntoView({ behavior: 'instant', block: 'center' }))
    await page.waitForTimeout(500)
    expect((await said()).length).toBe(before)
  })

  test('are there from the start with reduced motion, or with the animations paused', async ({ page }) => {
    await recordStates(page)
    await page.setViewportSize({ width: 390, height: 844 })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const see = async () => {
      await page.goto('/PortFolio/?lang=es')
      await expect(chapter(page)).toHaveAttribute('data-mode', 'flow')
      // Near first, as above: jumped to, it would never compile.
      await shots(page).first().evaluate((el) => window.scrollBy({ top: el.getBoundingClientRect().top - innerHeight * 1.3, behavior: 'instant' }))
      await page.waitForTimeout(800)
      await shots(page).first().evaluate((el) => el.scrollIntoView({ behavior: 'instant', block: 'center' }))
      await page.waitForTimeout(800)
      expect(Object.values(await page.evaluate(() => window.states)).flat()).not.toContain('compiling')
      await expect(shots(page).first().locator('img')).toBeVisible()
    }
    await see()
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.evaluate(() => localStorage.setItem('portfolio-pause-animations', 'true'))
    await see()
  })
})

test('a change of language in the middle of the journey keeps the place, the window and the selection', async ({ page }) => {
  await open(page)
  await goTo(page, 2 + REST)
  const stop = stopOf(page, 2)
  await expect(stop.locator('[data-window]')).toHaveAttribute('data-state', 'open')
  await expect(stop.locator('[data-code]')).toHaveAttribute('data-state', 'compiled')
  const before = await scrollY(page)
  const box = await stop.locator('[data-window]').boundingBox()
  // The switch is in the header, out of sight: only the keyboard gets there, and without moving the page here.
  await page.getByRole('button', { name: 'View in English' }).evaluate((el) => el.click())
  await expect(page.locator('[data-where]')).toHaveText('03 RAG Chatbot AI for your documents')
  await expect(stop.getByRole('heading', { name: 'RAG Chatbot' })).toBeInViewport()
  await expect(stop).toHaveAttribute('data-panel', 'ready')
  expect(Math.abs((await scrollY(page)) - before)).toBeLessThanOrEqual(2)
  expect(await stop.locator('[data-window]').boundingBox()).toEqual(box)
  await expect(page.locator('[data-constellation]')).toHaveAttribute('data-selection', 'project:chatbot-rag')
  // The titles still covered are measured with their new texts: the next one is uncovered whole.
  await goTo(page, 4 + REST)
  const title = stopOf(page, 4).getByRole('heading', { name: 'Sales Dashboards' })
  await expect(title).toBeInViewport()
  await expect(stopOf(page, 4).locator('h3 [data-block-reveal-cover]')).toHaveCount(0)
  await expect(page.locator('[data-where]')).toHaveText('05 Sales Dashboards Power BI & Tableau')
})

// Across the chapter.

for (const lang of ['es', 'en']) {
  for (const [width, height] of [[1024, 600], [1366, 650], [1920, 1000]]) {
    test(`every stop fits in the screen at ${width}×${height} (${lang})`, async ({ page }) => {
      await page.setViewportSize({ width, height })
      await open(page, { lang })
      for (const i of NAMES[lang].keys()) {
        await goTo(page, i + REST)
        const stop = stopOf(page, i)
        await expect(stop).toHaveAttribute('data-panel', 'ready')
        await expect(stop.locator('[data-window]')).toHaveAttribute('data-state', 'open')
        const { panel, big, bar } = await stop.evaluate((el) => {
          const plain = (box) => ({ left: box.left, right: box.right, top: box.top, bottom: box.bottom })
          // Its texts line by line, as one that does not fit goes out of its box; not the ones
          // for screen readers only, which are not seen.
          const element = el.querySelector('[data-tour-panel]')
          const boxes = [...element.children].map((child) => child.getBoundingClientRect())
          const texts = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
          while (texts.nextNode()) {
            if (texts.currentNode.parentElement.closest('.sr-only')) continue
            const range = document.createRange()
            range.selectNodeContents(texts.currentNode)
            boxes.push(...range.getClientRects())
          }
          return {
            panel: {
              left: Math.min(...boxes.map((box) => box.left)),
              right: Math.max(...boxes.map((box) => box.right)),
              top: Math.min(...boxes.map((box) => box.top)),
              bottom: Math.max(...boxes.map((box) => box.bottom)),
            },
            big: plain(el.querySelector('[data-window]').getBoundingClientRect()),
            bar: plain(document.querySelector('.chapter-bar').getBoundingClientRect()),
          }
        })
        expect(panel.left, `${i}`).toBeGreaterThanOrEqual(0)
        expect(panel.top, `${i}`).toBeGreaterThanOrEqual(bar.bottom)
        expect(big.top, `${i}`).toBeGreaterThanOrEqual(bar.bottom)
        expect(panel.right, `${i}: the panel and its window`).toBeLessThan(big.left)
        expect(big.right, `${i}`).toBeLessThanOrEqual(width)
        expect(Math.max(panel.bottom, big.bottom), `${i}`).toBeLessThanOrEqual(height)
      }
      // What the bar says is not cut, and leaves 8 px before its stars, at any stop.
      const said = page.locator('[data-where] > span')
      for (const [position, words] of [
        [-0.2, /^Stack/],
        ...KINDS[lang].map((kind, i) => [i + REST, kind]),
        [0.95, `${NAMES[lang][1]} ${lang === 'es' ? 'comparten' : 'both use'}`],
        [1.95, `${NAMES[lang][2]} ${lang === 'es' ? 'comparten' : 'both use'}`],
        [6.2, /^(Recorrido completo|Tour complete)/],
      ]) {
        await goTo(page, position)
        await expect(said.last()).toContainText(words)
        await expect(said).toHaveCount(1)
        const room = await said.evaluate((el) => {
          const right = Math.max(...[...el.children].map((child) => {
            const range = document.createRange()
            range.selectNodeContents(child)
            return range.getBoundingClientRect().right
          }))
          const star = document.querySelector('.bar-star').getBoundingClientRect().left
          return { cut: el.parentElement.getBoundingClientRect().right - right, star: star - right }
        })
        expect(room.cut, `${position}`).toBeGreaterThanOrEqual(0)
        expect(room.star, `${position}`).toBeGreaterThanOrEqual(8)
      }
    })
  }
}

test('stopping near the rest of a stop, the page goes there on its own', async ({ page }) => {
  await open(page)
  await goTo(page, 1.5)
  await page.mouse.move(400, 300)
  await page.mouse.wheel(0, 40)
  const rest = await page.evaluate((screens) => {
    const top = document.querySelector('[data-work]').getBoundingClientRect().top + window.scrollY
    return top + screens * innerHeight
  }, 0.5 + (1 + REST) * 1.5)
  await expect.poll(async () => Math.abs((await scrollY(page)) - rest), { timeout: 5000 }).toBeLessThanOrEqual(2)
  await expect(stopOf(page, 1)).toHaveAttribute('data-panel', 'ready')
})

test('the keyboard goes along the stops, and the page with it', async ({ page }) => {
  await open(page)
  await goTo(page, 0.1)
  await stopOf(page, 0).getByRole('link', { name: 'Demo' }).focus()
  await expect(stopOf(page, 0)).toHaveAttribute('data-panel', 'ready')
  await page.keyboard.press('Tab')
  await expect(stopOf(page, 1).getByRole('link', { name: 'Demo' })).toBeFocused()
  await expect(stopOf(page, 1)).toHaveAttribute('data-panel', 'ready')
  await expect(page.locator('[data-where]')).toHaveText('02 DataInsight AI Datos e informes con IA')
})
