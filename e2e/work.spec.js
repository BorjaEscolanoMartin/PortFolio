import { test, expect } from '@playwright/test'

// The work chapter in a real browser: what jsdom cannot show, such as layout, scroll and the
// lines between the pieces. The effects themselves are tested in lab-efectos.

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

const constellation = (page) => page.locator('[data-constellation]')
const lines = (page) => constellation(page).locator('svg line')
const tech = (page, id) => page.locator(`[data-tech="${id}"]`)

/** Opens the page and waits until the effects have started: every technology is then a toggle. */
async function open(page, lang = 'es') {
  await page.goto(`/PortFolio/?lang=${lang}`)
  await expect(tech(page, 'react')).toHaveAttribute('aria-pressed', 'false')
  await page.evaluate(() => document.fonts.ready)
}

/** One per technology of each project (src/data/projects.ts). */
const RELATIONS = 67

const goToChapter = (page) =>
  page.evaluate(() => document.getElementById('proyectos').scrollIntoView({ behavior: 'instant' }))

/** The farthest that a line ends from the centre of the dot of its technology, in pixels. */
const farthestLine = (page) =>
  constellation(page).evaluate((root) => {
    const origin = root.getBoundingClientRect()
    return Math.max(
      ...[...root.querySelectorAll('svg line')].map((line) => {
        const dot = root.querySelector(`[data-tech="${line.dataset.lineTech}"] [data-tech-dot]`).getBoundingClientRect()
        return Math.hypot(
          Number(line.getAttribute('x2')) - (dot.x + dot.width / 2 - origin.x),
          Number(line.getAttribute('y2')) - (dot.y + dot.height / 2 - origin.y),
        )
      }),
    )
  })

test('plays its entry when it is reached, and ends with everything shown', async ({ page }) => {
  await open(page)
  const name = tech(page, 'react').locator('.star-name')
  expect(await name.evaluate((el) => getComputedStyle(el).opacity)).toBe('0')
  await goToChapter(page)
  await expect(name).toHaveCSS('opacity', '1')
  // The entry clears its inline styles when it ends.
  await expect.poll(() => constellation(page).locator('.window[style*="opacity"]').count(), { timeout: 10_000 }).toBe(0)
  await expect(lines(page)).toHaveCount(RELATIONS)
  expect(await farthestLine(page)).toBeLessThan(1)
})

test('lights the projects of a technology on click', async ({ page }) => {
  await open(page)
  await goToChapter(page)
  await tech(page, 'sql').click()
  await expect(constellation(page)).toHaveAttribute('data-selection', 'tech:sql')
  await expect(page.locator('[data-project][data-state="lit"]')).toHaveCount(1)
  await expect(page.locator('[data-project="pets"]')).toHaveAttribute('data-state', 'lit')
  await expect(page.locator('[data-galaxy="data"] .galaxy-total')).toBeVisible()
})

test('after a change of language the lines still end on the dots, and the entry does not play again', async ({ page }) => {
  // Narrow enough for "Automatización · 6" to take two lines, and "Automation · 6" only one: its
  // stars move, and the constellation keeps its size.
  await page.setViewportSize({ width: 900, height: 800 })
  await open(page)
  await page.addStyleTag({ content: '[data-galaxy="automation"] .galaxy-title { max-width: 125px; min-height: 0; white-space: normal }' })
  await goToChapter(page)
  await expect.poll(() => constellation(page).locator('.window[style*="opacity"]').count(), { timeout: 10_000 }).toBe(0)
  const top = () => tech(page, 'openhab').evaluate((el) => el.offsetTop)
  const height = () => constellation(page).evaluate((el) => el.offsetHeight)
  const before = { top: await top(), height: await height() }
  // The chapter goes out of view, where a new constellation would wait hidden for its entry.
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))
  await expect(constellation(page)).not.toBeInViewport()
  await page.getByRole('button', { name: 'View in English' }).click()
  await expect(page.getByRole('heading', { name: 'Stack and projects' })).toBeAttached()
  // Read once: an entry played later would end at 1 too.
  expect(await tech(page, 'react').locator('.star-name').evaluate((el) => getComputedStyle(el).opacity)).toBe('1')
  expect(await top()).toBeLessThan(before.top)
  expect(await height()).toBe(before.height)
  await expect(lines(page)).toHaveCount(RELATIONS)
  expect(await farthestLine(page)).toBeLessThan(1)
})

for (const lang of ['es', 'en']) {
  for (const width of [320, 390, 860, 1280, 1920]) {
    test(`the constellation fits at ${width} px (${lang})`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 })
      // Without the entry, which moves the names while it waits.
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await open(page, lang)
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
      expect((await page.locator('[data-work]').boundingBox()).width).toBe(width)
      // No name reaches the next column, nor the edge of the page.
      const names = await page.locator('.star-name').evaluateAll((all) =>
        all.map((el) => {
          const next = el.closest('[data-galaxy]').nextElementSibling?.getBoundingClientRect()
          const box = el.getBoundingClientRect()
          const beside = next && next.top < box.bottom ? next.left : document.documentElement.clientWidth
          return { name: el.textContent, room: beside - box.right }
        }),
      )
      expect(names).toHaveLength(49)
      expect(names.filter(({ room }) => room < 0)).toEqual([])
    })
  }
}

test('on mobile, the first tap on a project selects it and says that another one opens it', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await open(page, 'en')
  await goToChapter(page)
  await expect(lines(page)).toHaveCount(0)
  const pets = page.locator('[data-project="pets"]')
  await pets.click()
  await expect(pets).toHaveAttribute('data-state', 'selected')
  expect(new URL(page.url()).hash).toBe('')
  const hint = await pets.locator('.window-label').evaluate((el) => getComputedStyle(el, '::after').content)
  expect(hint).toBe('" · Tap again to open"')
  await pets.click()
  expect(new URL(page.url()).hash).toBe('#/proyectos/pets')
})
