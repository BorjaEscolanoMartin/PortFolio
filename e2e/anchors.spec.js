import { expect, test } from '@playwright/test'

const URL_ES = '/PortFolio/?lang=es'

/** Where a section is on the screen, once the page is still. */
async function restingTop(page, id) {
  await page.waitForLoadState('load')
  let last = NaN
  await expect
    .poll(async () => {
      const before = last
      last = await page.locator(`#${id}`).evaluate((el) => el.getBoundingClientRect().top)
      return last === before
    }, { intervals: [200] })
    .toBe(true)
  return last
}

const scrollTo = (page, top) => page.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), top)
const scrollY = (page) => page.evaluate(() => window.scrollY)

for (const id of ['proyectos', 'experiencia', 'contacto']) {
  test(`opening the site with #${id} in the URL shows that section`, async ({ page }) => {
    await page.goto(`${URL_ES}#${id}`)
    const top = await restingTop(page, id)
    // The last section may not reach the top: the page ends before.
    const isAtEnd = await page.evaluate(() => window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 1)
    expect(Math.abs(top) <= 1 || isAtEnd).toBe(true)
    await expect(page.locator(`#${id}`)).toBeInViewport()
  })
}

/** Notes every place where the page is seen, from its start. */
const recordPlaces = (page) =>
  page.addInitScript(() => {
    window.places = []
    addEventListener('scroll', () => window.places.push(Math.round(window.scrollY)), { capture: true })
  })
const places = (page) => page.evaluate(() => window.places)

test('it goes there at once, without passing over the sections before it', async ({ page }) => {
  await recordPlaces(page)
  await page.goto(`${URL_ES}#contacto`)
  await restingTop(page, 'contacto')
  const end = await scrollY(page)
  expect(end).toBeGreaterThan(2000)
  // It can still settle a little, when an image or a font arrives.
  expect((await places(page)).filter((place) => Math.abs(place - end) > 200)).toEqual([])
})

test('without an anchor the site opens at the top', async ({ page }) => {
  await page.goto(URL_ES)
  await restingTop(page, 'inicio')
  expect(await scrollY(page)).toBe(0)
})

for (const hash of ['', '#contacto']) {
  test(`a reload and the back button keep the place where the page was (${hash || 'no anchor'})`, async ({ page }) => {
    await page.goto(URL_ES + hash)
    await restingTop(page, 'contacto')
    await scrollTo(page, 2500)
    // The browser writes the place in its history a moment later.
    await page.waitForTimeout(500)
    await page.reload()
    await restingTop(page, 'contacto')
    expect(await scrollY(page)).toBe(2500)
    await page.goto('about:blank')
    await page.goBack()
    await restingTop(page, 'contacto')
    expect(await scrollY(page)).toBe(2500)
  })
}

test('a link of the header still moves the page little by little', async ({ page }) => {
  await recordPlaces(page)
  await page.goto(URL_ES)
  // Two frames after the load (main.jsx).
  await expect(page.locator('html')).toHaveCSS('scroll-behavior', 'smooth')
  await page.locator('header').getByRole('link', { name: 'Trabajo' }).click()
  await expect.poll(() => page.locator('#proyectos').evaluate((el) => Math.abs(el.getBoundingClientRect().top)), { timeout: 10_000 }).toBeLessThanOrEqual(1)
  const end = await scrollY(page)
  const between = new Set((await places(page)).filter((place) => place > 0 && place < end))
  expect(between.size).toBeGreaterThan(3)
})
