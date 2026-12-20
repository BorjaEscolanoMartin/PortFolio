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
})

test.afterEach(() => {
  expect(errors, 'console errors').toEqual([])
})

const markSeen = (page) => page.evaluate(() => window.__heroMarkSeen)
const hero = (page) => page.locator('[data-hero]')
const covers = (page) => page.locator('[data-block-reveal-cover]')

test('plays the entry and ends it: the mark goes, the name reveal runs, the trail canvas is there', async ({ page }) => {
  await page.goto(PAGE)
  await expect(covers(page).first()).toBeAttached()
  await expect(page.locator('html')).not.toHaveAttribute(MARK, /.*/, { timeout: 10_000 })
  await expect(covers(page)).toHaveCount(0, { timeout: 10_000 })
  expect(await markSeen(page)).toBe(true)
  await expect(hero(page).locator('[data-code-trail] canvas')).toHaveCount(1)
  await expect(hero(page).locator('[data-word-rotate-word]')).toHaveCount(1)
})

test('saves "Pausar animaciones": the next visit starts paused, without the head script's mark', async ({ page }) => {
  await page.goto(PAGE)
  const pause = page.getByRole('button', { name: 'Pausar animaciones' })
  await expect(pause).toHaveAttribute('aria-pressed', 'false')
  await pause.click()
  await expect(pause).toHaveAttribute('aria-pressed', 'true')
  expect(await page.evaluate((key) => localStorage.getItem(key), PAUSE_KEY)).toBe('true')

  await page.reload()
  await expect(page.getByRole('button', { name: 'Pausar animaciones' })).toHaveAttribute('aria-pressed', 'true')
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

for (const width of [375, 1024, 1280]) {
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
  await expect(page.getByRole('button', { name: 'Pausar animaciones' })).toBeVisible()
})
