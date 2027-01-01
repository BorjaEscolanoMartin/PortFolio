import { expect, test } from '@playwright/test'

// The case view (docs/plans/rediseno-trabajo.md, U4, D2, D3 and 4.5): the URL says which case is open, it
// comes out of its window, and closing leaves the page as it was.

const START = '/PortFolio/?lang=es'
const REST = 0.74
const TOUR = { width: 1280, height: 800 }
const PHONE = { width: 390, height: 844 }

const dialog = (page) => page.getByRole('dialog')
const caseOf = (page) => page.locator('[data-case]')
const stopOf = (page, i) => page.locator('[data-tour-stop]').nth(i)
const viewCase = (page, i) => stopOf(page, i).getByRole('link', { name: /^Ver caso/ })
const scrollY = (page) => page.evaluate(() => window.scrollY)
const address = (page) => page.evaluate(() => location.search + location.hash)

async function open(page, { size = TOUR, hash = '' } = {}) {
  await page.setViewportSize(size)
  await page.goto(START + hash)
  await expect(page.locator('[data-work]')).toHaveAttribute('data-mode', size === TOUR ? 'tour' : 'flow')
  // The chapter's effects have started.
  await expect(page.locator('[data-tech="react"]')).toHaveAttribute('aria-pressed', 'false')
  await page.evaluate(() => document.fonts.ready)
}
/** Leaves the page at the rest of a stop, with its panel ready; in flow, with its links in view. */
async function goTo(page, i) {
  if ((await page.locator('[data-work]').getAttribute('data-mode')) === 'flow') {
    await stopOf(page, i).evaluate((el) => el.scrollIntoView({ behavior: 'instant', block: 'center' }))
  } else {
    await page.evaluate((screens) => {
      const top = document.querySelector('[data-work]').getBoundingClientRect().top + window.scrollY
      window.scrollTo({ top: top + screens * innerHeight, behavior: 'instant' })
    }, 0.5 + (i + REST) * 1.5)
    await expect(stopOf(page, i)).toHaveAttribute('data-panel', 'ready')
    await expect(stopOf(page, i).locator('[data-window]')).toHaveAttribute('data-state', 'open')
    // A click on a link that still moves is tried again by Playwright, which scrolls the page meanwhile.
    await viewCase(page, i).evaluate(async (link) => {
      const placeOf = () => Object.values(link.getBoundingClientRect().toJSON()).join()
      for (let still = 0, last = ''; still < 10; ) {
        await new Promise(requestAnimationFrame)
        const now = placeOf()
        still = now === last ? still + 1 : 0
        last = now
      }
    })
  }
}
async function isOpen(page, title) {
  await expect(dialog(page)).toHaveAccessibleName(title)
  await expect(caseOf(page)).toHaveAttribute('data-state', 'open')
}
const WAYS = {
  Volver: (page) => dialog(page).getByRole('button', { name: 'Volver' }).click(),
  Escape: (page) => page.keyboard.press('Escape'),
  'the back button': (page) => page.goBack(),
}

for (const size of [TOUR, PHONE]) {
  for (const [name, leave] of Object.entries(WAYS)) {
    test(`a case opens from its panel and ${name} leaves the page as it was, at ${size.width} px`, async ({ page }) => {
      await open(page, { size })
      await goTo(page, 1)
      await viewCase(page, 1).focus()
      const before = await scrollY(page)
      await viewCase(page, 1).press('Enter')
      await isOpen(page, 'DataInsight AI')
      expect(await address(page)).toBe('?lang=es#/proyectos/data-insight-ai')
      // The whole screen, and the page behind does not move.
      expect(await caseOf(page).boundingBox()).toEqual({ x: 0, y: 0, ...size })
      await page.mouse.move(100, 400)
      await page.mouse.wheel(0, 600)
      await page.waitForTimeout(200)
      expect(await scrollY(page)).toBe(before)

      await leave(page)
      await expect(caseOf(page)).toHaveAttribute('data-state', 'moving')
      await expect(dialog(page)).toHaveCount(0)
      expect(await address(page)).toBe('?lang=es')
      await expect(viewCase(page, 1)).toBeFocused()
      expect(await scrollY(page)).toBe(before)
      await expect(page.locator('html')).not.toHaveAttribute('style', /overflow/)
    })
  }
}

test('however many times Escape is pressed, the page stays in the site', async ({ page }) => {
  await open(page)
  await goTo(page, 1)
  await viewCase(page, 1).click()
  await isOpen(page, 'DataInsight AI')
  for (let i = 0; i < 4; i++) await page.keyboard.press('Escape')
  await expect(dialog(page)).toHaveCount(0)
  await page.waitForTimeout(300)
  expect(page.url()).toContain(START)
  expect(await address(page)).toBe('?lang=es')
})

for (const [size, slug, title, stop, focused] of [
  [TOUR, 'pets', 'Pets - Plataforma de alojamiento de mascotas', 3, 'Ver caso de Pets'],
  [TOUR, 'iris-ml', null, 5, 'Iris'],
  [PHONE, 'pets', 'Pets - Plataforma de alojamiento de mascotas', 3, 'Ver caso de Pets'],
]) {
  test(`the address of ${slug} opens it over its project, and closing stays in the site, at ${size.width} px`, async ({ page }) => {
    await page.setViewportSize(size)
    await page.goto('about:blank')
    await page.goto(`${START}#/proyectos/${slug}`)
    await expect(caseOf(page)).toHaveAttribute('data-state', 'open', { timeout: 10_000 })
    if (title) await isOpen(page, title)
    await expect(stopOf(page, stop)).toBeInViewport()
    if (size === TOUR) await expect(stopOf(page, stop)).toHaveAttribute('data-panel', 'ready')
    const entries = await page.evaluate(() => history.length)
    await page.keyboard.press('Escape')
    await expect(dialog(page)).toHaveCount(0)
    expect(await address(page)).toBe('?lang=es#proyectos')
    expect(await page.evaluate(() => history.length)).toBe(entries)
    await expect(stopOf(page, stop).getByRole('link', { name: focused, exact: true })).toBeFocused()
    await expect(stopOf(page, stop)).toBeInViewport()
    // Back takes to where the visitor was before.
    await page.goBack()
    expect(page.url()).toBe('about:blank')
  })
}

test('the forward button opens it again, and the focus goes to its link', async ({ page }) => {
  await open(page)
  await goTo(page, 1)
  await viewCase(page, 1).click()
  await isOpen(page, 'DataInsight AI')
  await page.goBack()
  await expect(dialog(page)).toHaveCount(0)
  const before = await scrollY(page)
  await page.goForward()
  await isOpen(page, 'DataInsight AI')
  await page.keyboard.press('Escape')
  await expect(dialog(page)).toHaveCount(0)
  expect(await address(page)).toBe('?lang=es')
  await expect(viewCase(page, 1)).toBeFocused()
  expect(await scrollY(page)).toBe(before)
})

test('the forward button halfway back brings the case out again, and it closes as always', async ({ page }) => {
  await open(page)
  await goTo(page, 1)
  const before = await scrollY(page)
  await viewCase(page, 1).click()
  await isOpen(page, 'DataInsight AI')
  for (const wait of [60, 250, 420]) {
    const states = await page.evaluate(async (ms) => {
      const caseState = () => document.querySelector('[data-case]').dataset.state
      const turned = () => new Promise((done) => window.addEventListener('hashchange', done, { once: true }))
      history.back()
      await turned()
      await new Promise((done) => setTimeout(done, ms))
      const halfway = caseState()
      history.forward()
      await turned()
      return [halfway, document.querySelector('dialog').open]
    }, wait)
    expect(states).toEqual(['moving', true])
    await isOpen(page, 'DataInsight AI')
    await page.waitForTimeout(600)
    await isOpen(page, 'DataInsight AI')
  }
  await page.keyboard.press('Escape')
  await expect(dialog(page)).toHaveCount(0)
  expect(await address(page)).toBe('?lang=es')
  await expect(viewCase(page, 1)).toBeFocused()
  expect(await scrollY(page)).toBe(before)
})

test('another case asked for with the first one still closing opens with its own content', async ({ page }) => {
  await open(page)
  await goTo(page, 1)
  await viewCase(page, 1).click()
  await isOpen(page, 'DataInsight AI')
  await page.evaluate(async () => {
    history.back()
    await new Promise((done) => window.addEventListener('hashchange', done, { once: true }))
    await new Promise((done) => setTimeout(done, 150))
    document.querySelector('[data-project="pets"]').click()
  })
  await isOpen(page, /^Pets/)
  await page.keyboard.press('Escape')
  await expect(dialog(page)).toHaveCount(0)
  expect(await address(page)).toBe('?lang=es')
  await expect(page.locator('[data-flip-out]')).toHaveCount(1)
})

test('with the language changed between two entries, the case still follows the URL', async ({ page }) => {
  await open(page)
  await goTo(page, 1)
  await viewCase(page, 1).click()
  await isOpen(page, 'DataInsight AI')
  await page.keyboard.press('Escape')
  await expect(dialog(page)).toHaveCount(0)
  // Chromium does not fire `hashchange` between entries whose query is different too.
  await page.getByRole('button', { name: 'View in English' }).evaluate((button) => button.click())
  await expect(page).toHaveURL(/lang=en$/)
  await page.goForward()
  await isOpen(page, 'DataInsight AI')
  await page.keyboard.press('Escape')
  await expect(dialog(page)).toHaveCount(0)
  expect(await address(page)).toBe('?lang=en')
  await page.goForward()
  await isOpen(page, 'DataInsight AI')
  await page.reload()
  await isOpen(page, 'DataInsight AI')
  await page.keyboard.press('Escape')
  await expect(dialog(page)).toHaveCount(0)
  expect(await address(page)).toBe('?lang=en')
})

for (const when of ['before the effects arrive', 'just after loading', 'while the page is being taken to its project']) {
  test(`whoever leaves a case's address ${when} is not taken to its project`, async ({ page }) => {
    let arrive = () => {}
    if (when === 'before the effects arrive') {
      const held = new Promise((done) => (arrive = done))
      await page.route(/assets\/workEffects-.*\.js/, async (route) => {
        await held
        await route.continue()
      })
    }
    await page.setViewportSize(TOUR)
    await page.goto('about:blank')
    await page.goto(`${START}#/proyectos/pets`)
    if (when === 'while the page is being taken to its project') {
      await page.waitForFunction(() => document.querySelector('[data-tech="react"]').hasAttribute('aria-pressed'), null, { polling: 'raf' })
    }
    await page.locator('header a[href="#contacto"]').first().evaluate((link) => link.click())
    const top = () => page.locator('#contacto').evaluate((el) => Math.round(el.getBoundingClientRect().top))
    if (when === 'before the effects arrive') {
      await expect.poll(top).toBe(0)
      arrive()
    }
    await expect(page.locator('[data-tech="react"]')).toHaveAttribute('aria-pressed', 'false')
    await page.waitForTimeout(1500)
    expect(Math.abs(await top())).toBeLessThanOrEqual(2)
    await expect(dialog(page)).toHaveCount(0)
  })
}

test('the forward button gives the focus back to the miniature that opened the case, and the page stays', async ({ page }) => {
  await open(page)
  await page.evaluate(() => document.querySelector('[data-work]').scrollIntoView({ behavior: 'instant' }))
  await expect.poll(() => page.locator('.window[style*="opacity"]').count(), { timeout: 10_000 }).toBe(0)
  const before = await scrollY(page)
  const miniature = page.locator('[data-project="pets"]')
  await miniature.click()
  await isOpen(page, /^Pets/)
  await page.goBack()
  await expect(dialog(page)).toHaveCount(0)
  await page.goForward()
  await isOpen(page, /^Pets/)
  await page.keyboard.press('Escape')
  await expect(dialog(page)).toHaveCount(0)
  await expect(miniature).toBeFocused()
  await page.waitForTimeout(500)
  expect(await scrollY(page)).toBe(before)
})

test('with the miniature that opened the case out of reach, the focus goes to the link of its panel', async ({ page }) => {
  await open(page)
  await page.evaluate(() => document.querySelector('[data-work]').scrollIntoView({ behavior: 'instant' }))
  await expect.poll(() => page.locator('.window[style*="opacity"]').count(), { timeout: 10_000 }).toBe(0)
  await page.locator('[data-project="pets"]').click()
  await isOpen(page, /^Pets/)
  await page.goBack()
  await expect(dialog(page)).toHaveCount(0)
  // During the journey the constellation is inert.
  await goTo(page, 1)
  await page.goForward()
  await isOpen(page, /^Pets/)
  await page.keyboard.press('Escape')
  await expect(dialog(page)).toHaveCount(0)
  await expect(viewCase(page, 3)).toBeFocused()
})

test('a window that changes its size with the case open does not move the page on closing', async ({ page }) => {
  await open(page)
  await goTo(page, 3)
  await viewCase(page, 3).click()
  await isOpen(page, /^Pets/)
  const opened = await scrollY(page)
  await page.setViewportSize({ width: 1280, height: 640 })
  // The journey measures itself again a moment later.
  await expect.poll(() => scrollY(page)).not.toBe(opened)
  await page.waitForTimeout(500)
  // In every frame: the focus would bring the page back a moment later.
  await page.evaluate(() => {
    const from = window.scrollY
    window.farthest = 0
    requestAnimationFrame(function look() {
      window.farthest = Math.max(window.farthest, Math.abs(window.scrollY - from))
      requestAnimationFrame(look)
    })
  })
  await page.keyboard.press('Escape')
  await expect(dialog(page)).toHaveCount(0)
  await page.waitForTimeout(500)
  expect(await page.evaluate(() => window.farthest)).toBeLessThanOrEqual(2)
  await expect(stopOf(page, 3)).toHaveAttribute('data-panel', 'ready')
  expect(await page.evaluate(() => history.scrollRestoration)).toBe('auto')
})

test('a reload with a case open from its panel keeps it, and the place of the page', async ({ page }) => {
  await open(page)
  await goTo(page, 2)
  await viewCase(page, 2).click()
  await isOpen(page, 'Chatbot RAG con LangChain')
  await page.waitForTimeout(300)
  await page.reload()
  await isOpen(page, 'Chatbot RAG con LangChain')
  await page.keyboard.press('Escape')
  await expect(dialog(page)).toHaveCount(0)
  expect(await address(page)).toBe('?lang=es')
  await expect(stopOf(page, 2)).toHaveAttribute('data-panel', 'ready')
})

test('from the constellation it comes out of its miniature, and the focus goes back to it', async ({ page }) => {
  await open(page)
  await page.evaluate(() => document.querySelector('[data-work]').scrollIntoView({ behavior: 'instant' }))
  await expect.poll(() => page.locator('.window[style*="opacity"]').count(), { timeout: 10_000 }).toBe(0)
  for (const [slug, piece] of [['pets', '[data-project="pets"] [data-mini]'], ['yolo', '[data-project="yolo"]']]) {
    await page.locator(`[data-project="${slug}"]`).click()
    await expect(page.locator(piece)).toHaveAttribute('data-flip-out', '')
    await expect(caseOf(page)).toHaveAttribute('data-state', 'open')
    await page.keyboard.press('Escape')
    await expect(dialog(page)).toHaveCount(0)
    await expect(page.locator(`[data-project="${slug}"]`)).toBeFocused()
    await expect(page.locator(piece)).not.toHaveAttribute('data-flip-out')
  }
})

test('on a phone the first tap on a project of the constellation selects it, and the second opens its case', async ({ browser }) => {
  const context = await browser.newContext({ viewport: PHONE, hasTouch: true, isMobile: true })
  const page = await context.newPage()
  await page.goto(START)
  await expect(page.locator('[data-tech="react"]')).toHaveAttribute('aria-pressed', 'false')
  const window = page.locator('[data-project="tuytu-tech"]')
  await window.scrollIntoViewIfNeeded()
  await expect.poll(() => page.locator('.window[style*="opacity"]').count(), { timeout: 10_000 }).toBe(0)
  await window.tap()
  await expect(window).toHaveAttribute('data-state', 'selected')
  await expect(dialog(page)).toHaveCount(0)
  await window.tap()
  await isOpen(page, 'TuyTu Tech')
  await context.close()
})

test('Escape closes the case and leaves the technology that was pinned', async ({ page }) => {
  await open(page)
  await page.evaluate(() => document.querySelector('[data-work]').scrollIntoView({ behavior: 'instant' }))
  await page.locator('[data-tech="sql"]').click()
  await page.locator('[data-project="pets"]').click()
  await isOpen(page, /^Pets/)
  await page.keyboard.press('Escape')
  await expect(dialog(page)).toHaveCount(0)
  await page.mouse.move(5, 5)
  await expect(page.locator('[data-tech="sql"]')).toHaveAttribute('aria-pressed', 'true')
  await page.keyboard.press('Escape')
  await expect(page.locator('[data-tech="sql"]')).toHaveAttribute('aria-pressed', 'false')
})

test('with Ctrl it opens in another tab, as any link', async ({ page, context }) => {
  await open(page)
  await goTo(page, 0)
  const [other] = await Promise.all([context.waitForEvent('page'), viewCase(page, 0).click({ modifiers: ['ControlOrMeta'] })])
  await expect(other).toHaveURL(/#\/proyectos\/tuytu-tech$/)
  await expect(dialog(page)).toHaveCount(0)
  expect(await address(page)).toBe('?lang=es')
})

test('the link of a panel that is not ready yet does nothing', async ({ page }) => {
  await open(page)
  await goTo(page, 1)
  // The keyboard can get to it before the journey does.
  await expect(stopOf(page, 4)).not.toHaveAttribute('data-panel', 'ready')
  await viewCase(page, 4).evaluate((link) => link.click())
  await page.waitForTimeout(300)
  expect(await address(page)).toBe('?lang=es')
  await expect(dialog(page)).toHaveCount(0)
})

test('a case opened before its animation arrives goes without it, and the next one has it', async ({ page }) => {
  let arrive
  const held = new Promise((done) => (arrive = done))
  await page.route(/assets\/caseView-.*\.js/, async (route) => {
    await held
    await route.continue()
  })
  await page.setViewportSize(PHONE)
  await page.goto(START)
  await viewCase(page, 0).click()
  await expect(dialog(page)).toHaveAccessibleName('TuyTu Tech')
  const arrived = page.waitForResponse(/assets\/caseView-.*\.js/)
  arrive()
  await (await arrived).finished()
  await page.waitForTimeout(200)
  await expect(caseOf(page)).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(dialog(page)).toHaveCount(0)
  await viewCase(page, 0).click()
  await isOpen(page, 'TuyTu Tech')
})

for (const piece of ['caseView', 'workEffects']) {
  test(`without ${piece}, which does not load, the cases open and close all the same`, async ({ page }) => {
    await page.route(new RegExp(`assets/${piece}-.*\\.js`), (route) => route.abort())
    await page.setViewportSize(PHONE)
    await page.goto(START)
    await viewCase(page, 0).click()
    await expect(dialog(page)).toHaveAccessibleName('TuyTu Tech')
    await expect(caseOf(page)).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(dialog(page)).toHaveCount(0)
    await expect(viewCase(page, 0)).toBeFocused()
    expect(await address(page)).toBe('?lang=es')
  })
}

for (const size of [{ width: 320, height: 640 }, PHONE, { width: 1024, height: 600 }, { width: 2560, height: 1271 }]) {
  test(`everything in a case can be read and reached, at ${size.width} px`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.setViewportSize(size)
    for (const [slug, last] of [['data-insight-ai', 'Demo pública con datos sintéticos, sin registro'], ['domotica-llm', null], ['cuadros-de-mando', null]]) {
      await page.goto('about:blank')
      await page.goto(`${START}#/proyectos/${slug}`)
      await expect(caseOf(page)).toHaveAttribute('data-state', 'open', { timeout: 10_000 })
      expect(await caseOf(page).evaluate((el) => el.scrollWidth - el.clientWidth), slug).toBe(0)
      const out = await caseOf(page).evaluate((el) => [...el.querySelectorAll('h2, h3, p, li, a, button, img')].filter((one) => {
        const { left, right } = one.getBoundingClientRect()
        return left < 0 || right > innerWidth
      }).length)
      expect(out, slug).toBe(0)
      // "Volver" is always there, also at the end of the case.
      await caseOf(page).evaluate((el) => el.scrollTo(0, el.scrollHeight))
      if (last) await expect(dialog(page).getByText(last)).toBeInViewport()
      await expect(dialog(page).getByRole('button', { name: 'Volver' })).toBeInViewport()
    }
  })
}
