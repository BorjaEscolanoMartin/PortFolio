import { test, expect } from '@playwright/test'

// Smoke test of the redesigned hero in a real browser (plan, commit 15): what jsdom cannot
// show, such as layout, WebGL, fonts and the head script. The effects themselves are tested
// in lab-efectos.

const PAGE = '/PortFolio/?lang=es'
const MARK = 'data-hero-intro-pending'
const PAUSE_KEY = 'portfolio-pause-animations'

let errors

test.beforeEach(async ({ page }) => {
  errors = []
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  // Records whether the head script ever marked the page: it can be gone before any check.
  await page.addInitScript((mark) => {
    window.__heroMarkSeen = false
    // Init scripts run before <html> exists: watch the document and its subtree.
    new MutationObserver(() => {
      if (document.documentElement?.hasAttribute(mark)) window.__heroMarkSeen = true
    }).observe(document, { attributes: true, subtree: true, attributeFilter: [mark] })
  }, MARK)
  // And the covers of the name, which last less than a second.
  await page.addInitScript(() => {
    window.__heroCoversSeen = false
    new MutationObserver(() => {
      window.__heroCoversSeen ||= document.querySelector('[data-hero] [data-block-reveal-cover]') !== null
    }).observe(document, { childList: true, subtree: true })
  })
})

test.afterEach(() => {
  expect(errors, 'console errors').toEqual([])
})

const markSeen = (page) => page.evaluate(() => window.__heroMarkSeen)
const hero = (page) => page.locator('[data-hero]')
/** The chapter's bar has another one. */
const headerPause = (page) => page.locator('header').getByRole('button', { name: 'Pausar animaciones' })
/** Of the hero: the titles of the journey have theirs. */
const covers = (page) => hero(page).locator('[data-block-reveal-cover]')

test('plays the entry and ends it: the mark goes, the name reveal runs, the trail canvas is there', async ({ page }) => {
  await page.goto(PAGE)
  await page.waitForFunction(() => window.__heroCoversSeen)
  await expect(page.locator('html')).not.toHaveAttribute(MARK, /.*/, { timeout: 10_000 })
  await expect(covers(page)).toHaveCount(0, { timeout: 10_000 })
  expect(await markSeen(page)).toBe(true)
  await expect(hero(page).locator('[data-code-trail] canvas')).toHaveCount(1)
  await expect(hero(page).locator('[data-word-rotate-word]')).toHaveCount(1)
})

test('saves "Pausar animaciones": the next visit starts paused, without the head script mark', async ({ page }) => {
  await page.goto(PAGE)
  const pause = headerPause(page)
  await expect(pause).toHaveAttribute('aria-pressed', 'false')
  await pause.click()
  await expect(pause).toHaveAttribute('aria-pressed', 'true')
  expect(await page.evaluate((key) => localStorage.getItem(key), PAUSE_KEY)).toBe('true')

  await page.reload()
  await expect(headerPause(page)).toHaveAttribute('aria-pressed', 'true')
  await expect(hero(page).locator('[data-code-trail] canvas')).toHaveCount(1)
  expect(await markSeen(page)).toBe(false)
  await expect(covers(page)).toHaveCount(0)
})

test('the language switch makes the line rotate the English words', async ({ page }) => {
  await page.goto(PAGE)
  await expect(covers(page)).toHaveCount(0, { timeout: 10_000 })
  await page.getByRole('button', { name: 'View in English' }).click()
  await expect(hero(page).getByText('I build interfaces, end-to-end web products, tested APIs, data analytics and AI solutions.')).toBeAttached()
  const word = hero(page).locator('[data-word-rotate-word]')
  await expect(word).toHaveCount(1)
  // The second English word, typed in by the rotation: no Spanish list has it.
  await expect(word).toContainText('end-to-end', { timeout: 15_000 })
})

const HEADER_WIDTHS = [320, 375, 768, 1024, 1280]

for (const width of HEADER_WIDTHS) {
  for (const lang of ['es', 'en']) {
    test(`no header control leaves the screen at ${width} px (${lang})`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 })
      await page.goto(`/PortFolio/?lang=${lang}`)
      const controls = page.locator('header').locator('a, button')
      const boxes = []
      for (const control of await controls.all()) {
        if (!(await control.isVisible())) continue
        const box = await control.boundingBox()
        boxes.push({ name: (await control.getAttribute('aria-label')) ?? (await control.innerText()), box })
      }
      expect(boxes.length).toBeGreaterThan(0)
      for (const { name, box } of boxes) {
        expect(box.x, `${name}: left edge`).toBeGreaterThanOrEqual(0)
        expect(box.x + box.width, `${name}: right edge`).toBeLessThanOrEqual(width)
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
    })
  }
}

test('at 375 px the header pause button is named "Pausar animaciones"', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 })
  await page.goto(PAGE)
  await expect(headerPause(page)).toBeVisible()
})

for (const width of HEADER_WIDTHS) {
  for (const lang of ['es', 'en']) {
    test(`header controls do not overlap and measure at least 24×24 px at ${width} px (${lang})`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 })
      await page.goto(`/PortFolio/?lang=${lang}`)
      await page.evaluate(() => document.fonts.ready)
      const boxes = []
      for (const control of await page.locator('header').locator('a, button').all()) {
        if (!(await control.isVisible())) continue
        const name = (await control.getAttribute('aria-label')) ?? (await control.innerText())
        boxes.push({ name, ...(await control.boundingBox()) })
      }
      // Brand, pause, ES and EN, plus the menu button or the three links.
      expect(boxes).toHaveLength(width < 768 ? 5 : 7)
      for (const box of boxes) {
        expect(box.width, `${box.name}: width`).toBeGreaterThanOrEqual(24)
        expect(box.height, `${box.name}: height`).toBeGreaterThanOrEqual(24)
      }
      for (const [i, a] of boxes.entries()) {
        for (const b of boxes.slice(i + 1)) {
          const apart =
            a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y
          expect(apart, `${a.name} and ${b.name} do not overlap`).toBe(true)
        }
      }
    })
  }
}

for (const width of HEADER_WIDTHS) {
  for (const lang of ['es', 'en']) {
    test(`the header keeps its side margins and the gaps between its parts at ${width} px (${lang})`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 })
      await page.goto(`/PortFolio/?lang=${lang}`)
      await page.evaluate(() => document.fonts.ready)
      const { left, right, gaps } = await page.locator('header').evaluate((header) => {
        const parts = [...header.children].map((part) => part.getBoundingClientRect()).filter((box) => box.width > 0)
        return {
          left: parts[0].left,
          right: innerWidth - parts.at(-1).right,
          gaps: parts.slice(1).map((box, i) => box.left - parts[i].right),
        }
      })
      // The lab's clamp(1rem, 4vw, 3rem).
      const margin = Math.min(Math.max(16, width * 0.04), 48)
      expect(left).toBeCloseTo(margin, 0)
      expect(right).toBeCloseTo(margin, 0)
      // Below 768 px there is one gap, between the brand and the controls: the lab's 16 px, or
      // at least 4 px on phones under 360 px. From 768 px, two gaps of 16 px and room for a classic scrollbar (17 px), which the
      // media query counts as part of the width.
      const spare = gaps.reduce((sum, gap) => sum + gap, 0)
      expect(spare).toBeGreaterThanOrEqual(width < 360 ? 4 : width < 768 ? 16 : 2 * 16 + 17)
    })
  }
}

test('the header lies over the hero, edge to edge, and scrolls away with the page', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(PAGE)
  const header = page.locator('header')
  expect(await header.boundingBox()).toEqual({ x: 0, y: 0, width: 1440, height: 64 })
  expect((await hero(page).boundingBox()).y).toBe(0)
  await expect(header).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
  // The lab's side margins: clamp(1rem, 4vw, 3rem), 48 px here.
  expect((await header.getByRole('link', { name: 'BEM_DEV' }).boundingBox()).x).toBe(48)
  const languages = await header.getByRole('button', { name: 'View in English' }).locator('..').boundingBox()
  expect(languages.x + languages.width).toBeCloseTo(1440 - 48, 0)
  await page.evaluate(() => window.scrollTo({ top: 300, behavior: 'instant' }))
  await expect.poll(async () => (await header.boundingBox()).y).toBe(-300)
})

test('the links and the pause text are in the bar from 768 px, and in the menu or hidden below', async ({ page }) => {
  await page.goto(PAGE)
  const pause = headerPause(page)
  const link = page.locator('header').getByRole('link', { name: 'Trabajo' })
  const menu = page.getByRole('button', { name: 'Menú' })
  await page.setViewportSize({ width: 768, height: 800 })
  await expect(pause.getByText('Pausar animaciones')).toBeVisible()
  await expect(link).toBeVisible()
  await expect(menu).toBeHidden()
  await page.setViewportSize({ width: 767, height: 800 })
  await expect(pause).toBeVisible()
  await expect(pause.getByText('Pausar animaciones')).toBeHidden()
  await expect(link).toHaveCount(0)
  await expect(menu).toBeVisible()
})

test('at 375 px the open menu covers the hero, without moving it, and closes from 768 px', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 })
  await page.goto(PAGE)
  await expect(covers(page)).toHaveCount(0, { timeout: 10_000 })
  const menu = page.getByRole('button', { name: 'Menú' })
  const before = await hero(page).boundingBox()
  await menu.click()
  await expect(menu).toHaveAttribute('aria-expanded', 'true')
  for (const name of ['Trabajo', 'Trayectoria', 'Contacto']) {
    const link = page.locator('header').getByRole('link', { name })
    await expect(link).toBeVisible()
    // Nothing of the hero is over the link: the topmost element at its center is the link.
    expect(await link.evaluate((el) => {
      const { left, top, width, height } = el.getBoundingClientRect()
      return document.elementFromPoint(left + width / 2, top + height / 2) === el
    }), name).toBe(true)
  }
  expect(await hero(page).boundingBox()).toEqual(before)
  // Opaque (--color-bg): the giant name does not show through.
  const panel = page.locator(`[id="${await menu.getAttribute('aria-controls')}"]`)
  await expect(panel).toHaveCSS('background-color', 'rgb(11, 13, 9)')

  // By its attribute: from 768 px the button is hidden and has no role. Checked there, before
  // going back, or the change could be reported when the window is narrow again.
  const menuButton = page.locator('header button[aria-controls]')
  await page.setViewportSize({ width: 768, height: 800 })
  await expect(menuButton).toHaveAttribute('aria-expanded', 'false')
})

for (const width of [375, 1280]) {
  test(`the links have the pause button's font and size, not forced to upper case, at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    await page.goto(PAGE)
    if (width < 768) await page.getByRole('button', { name: 'Menú' }).click()
    const font = (locator) =>
      locator.evaluate((el) => {
        const { fontFamily, fontSize, fontWeight, textTransform } = getComputedStyle(el)
        return { fontFamily, fontSize, fontWeight, textTransform }
      })
    const pauseFont = await font(headerPause(page))
    expect(pauseFont.fontFamily).toMatch(/^"?JetBrains Mono"?,/)
    expect(pauseFont.textTransform).toBe('none')
    for (const name of ['Trabajo', 'Trayectoria', 'Contacto']) {
      const link = page.locator('header').getByRole('link', { name })
      await expect(link).toBeVisible()
      expect(await font(link), name).toEqual(pauseFont)
    }
  })
}

for (const width of [375, 1280]) {
  test(`every anchor leaves its section at the top of the window at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    // Without the page's smooth scrolling, each jump is immediate.
    await page.goto(PAGE)
    await page.addStyleTag({ content: 'html, body { scroll-behavior: auto !important }' })
    const tops = {}
    for (const id of ['sobre-mi', 'competencias', 'experiencia', 'proyectos', 'contacto']) {
      tops[id] = await page.evaluate((hash) => {
        location.hash = hash
        // + 0: a top of -0.3 rounds to -0, which toEqual tells apart from 0.
        return Math.round(document.getElementById(hash).getBoundingClientRect().top) + 0
      }, id)
    }
    expect(tops).toEqual({ 'sobre-mi': 0, competencias: 0, experiencia: 0, proyectos: 0, contacto: 0 })
  })
}

test('the header links go to their sections', async ({ page }) => {
  for (const [name, id] of [['Trabajo', 'proyectos'], ['Trayectoria', 'experiencia'], ['Contacto', 'contacto']]) {
    await page.goto(PAGE)
    await page.locator('header').getByRole('link', { name }).click()
    await expect
      .poll(() => page.locator(`#${id}`).evaluate((section) => Math.round(section.getBoundingClientRect().top) + 0))
      .toBe(0)
  }
})

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false })

  test('shows who this is and links that work, readable on the page background', async ({ page }) => {
    await page.goto(PAGE)
    const title = page.getByRole('heading', { name: 'Borja Escolano Martín' })
    await expect(title).toBeVisible()
    await expect(title).toHaveCSS('color', 'rgb(236, 236, 230)')
    await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(0, 0, 0)')
    const cv = page.getByRole('link', { name: 'Descargar CV' })
    await expect(cv).toBeVisible()
    const url = await cv.evaluate((link) => link.href)
    const response = await page.request.get(url)
    expect(response.headers()['content-type']).toContain('application/pdf')
  })
})
