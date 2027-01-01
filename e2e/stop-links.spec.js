import { expect, test } from '@playwright/test'

// What leads to a stop, its buttons, and the captures of the lab, the only projects with a case
// (docs/plans/rediseno-trabajo.md, U23).

const TOUR = { width: 1280, height: 800 }
const PHONE = { width: 390, height: 844 }
const START = '/PortFolio/?lang=es'
const LIME = 'rgb(163, 230, 53)'
const REST = 0.74
const LAB = 5
const IDS = ['tuytu-tech', 'data-insight-ai', 'chatbot-rag', 'pets', 'cuadros-de-mando', 'laboratorio']
const SHOTS = ['yolo', 'email-automation', 'domotica-llm', 'iris-ml']

const stopOf = (page, i) => page.locator('[data-tour-stop]').nth(i)
const dialog = (page) => page.getByRole('dialog')
const project = (page, slug) => page.locator(`[data-project="${slug}"]`)
const shotOf = (page, slug) => page.locator(`[data-shot-of="${slug}"]`).getByRole('link')
const address = (page) => page.evaluate(() => location.search + location.hash)
const scrollY = (page) => page.evaluate(() => Math.round(window.scrollY))

async function started(page) {
  await expect(page.locator('[data-tech="react"]')).toHaveAttribute('aria-pressed', 'false', { timeout: 10_000 })
  await page.evaluate(() => document.fonts.ready)
}
async function open(page, { size = TOUR, hash = '', reduced = false } = {}) {
  if (reduced) await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize(size)
  await page.goto('about:blank')
  await page.goto(START + hash)
  await started(page)
}
/** With the constellation in its place, its entry ended. */
async function seeProjects(page) {
  await page.evaluate(() => document.querySelector('[data-work]').scrollIntoView({ behavior: 'instant' }))
  await expect.poll(() => page.locator('.window[style*="opacity"]').count(), { timeout: 10_000 }).toBe(0)
}
async function goTo(page, stop) {
  await page.evaluate((screens) => {
    const top = document.querySelector('[data-work]').getBoundingClientRect().top + window.scrollY
    window.scrollTo({ top: top + screens * innerHeight, behavior: 'instant' })
  }, 0.5 + (stop + REST) * 1.5)
  await expect(stopOf(page, stop)).toHaveAttribute('data-panel', 'ready')
  await expect(stopOf(page, stop).locator('[data-window]')).toHaveAttribute('data-state', 'open')
  // A click on a link that still moves is tried again by Playwright, which scrolls the page meanwhile.
  await stopOf(page, stop).locator('[data-tour-panel] a').first().evaluate(async (link) => {
    const placeOf = () => Object.values(link.getBoundingClientRect().toJSON()).join()
    for (let still = 0, last = ''; still < 10; ) {
      await new Promise(requestAnimationFrame)
      const now = placeOf()
      still = now === last ? still + 1 : 0
      last = now
    }
  })
}

test('in the constellation, each window takes to its stop, and the four of the lab to the lab', async ({ page }) => {
  await open(page)
  for (const [slug, stop] of [['tuytu-tech', 0], ['pets', 3], ['yolo', LAB], ['iris-ml', LAB]]) {
    await seeProjects(page)
    await project(page, slug).click()
    // A change of project takes 4.3 s.
    await expect(stopOf(page, stop), slug).toHaveAttribute('data-panel', 'ready', { timeout: 15_000 })
    await expect(dialog(page)).toHaveCount(0)
    expect(await address(page), slug).toBe('?lang=es')
  }
})

test('out of the journey they take to its card', async ({ page }) => {
  await open(page, { reduced: true })
  for (const [slug, stop] of [['cuadros-de-mando', 4], ['domotica-llm', LAB]]) {
    await seeProjects(page)
    await project(page, slug).click()
    await expect(stopOf(page, stop).getByRole('heading'), slug).toBeInViewport()
    await expect.poll(() => stopOf(page, stop).evaluate((el) => Math.abs(Math.round(el.getBoundingClientRect().top)))).toBeLessThanOrEqual(1)
    await expect(dialog(page)).toHaveCount(0)
    expect(await address(page), slug).toBe('?lang=es')
  }
})

for (const reduced of [false, true]) {
  test(`with the keyboard the focus goes along, to the first link of its text${reduced ? ', out of the journey too' : ''}`, async ({ page }) => {
    await open(page, { reduced })
    for (const [slug, stop, name] of [['pets', 3, 'Código de Pets'], ['email-automation', LAB, 'YOLO']]) {
      await seeProjects(page)
      await project(page, slug).focus()
      await page.keyboard.press('Enter')
      const first = stopOf(page, stop).getByRole('link', { name, exact: true })
      await expect(first).toBeFocused()
      await expect(first).toBeInViewport()
      if (!reduced) await expect(stopOf(page, stop)).toHaveAttribute('data-panel', 'ready')
      expect(await address(page), slug).toBe('?lang=es')
    }
  })
}

test('with Ctrl a window of the constellation opens the address of its stop in another tab', async ({ page, context }) => {
  await open(page)
  for (const [slug, id] of [['pets', 'pets'], ['yolo', 'laboratorio']]) {
    await seeProjects(page)
    const before = await scrollY(page)
    const [other] = await Promise.all([context.waitForEvent('page'), project(page, slug).click({ modifiers: ['ControlOrMeta'] })])
    await expect(other).toHaveURL(new RegExp(`#/proyectos/${id}$`))
    await other.close()
    expect(await scrollY(page)).toBe(before)
  }
})

for (const size of [TOUR, PHONE]) {
  for (const i of [0, 3, LAB]) {
    test(`the address of ${IDS[i]} takes to its stop and opens nothing, at ${size.width} px`, async ({ page }) => {
      await open(page, { size, hash: `#/proyectos/${IDS[i]}` })
      await expect(stopOf(page, i).getByRole('heading')).toBeInViewport()
      if (size === TOUR) await expect(stopOf(page, i)).toHaveAttribute('data-panel', 'ready')
      await page.waitForTimeout(300)
      await expect(dialog(page)).toHaveCount(0)
      expect(await address(page)).toBe(`?lang=es#/proyectos/${IDS[i]}`)
    })
  }
}

test('that address, followed with the page open, takes to its stop; a case of the lab, a reload and the back button leave the page where it is', async ({ page }) => {
  await open(page)
  await page.evaluate(() => (location.hash = '#/proyectos/chatbot-rag'))
  await expect(stopOf(page, 2)).toHaveAttribute('data-panel', 'ready')
  await goTo(page, LAB)
  await shotOf(page, 'yolo').click()
  await expect(dialog(page)).toHaveAccessibleName('Detección de objetos con YOLO')
  await page.keyboard.press('Escape')
  await expect(dialog(page)).toHaveCount(0)
  expect(await address(page)).toBe('?lang=es#/proyectos/chatbot-rag')
  await page.waitForTimeout(600)
  await expect(stopOf(page, LAB)).toHaveAttribute('data-panel', 'ready')
  await page.reload()
  await started(page)
  await page.waitForTimeout(600)
  await expect(stopOf(page, LAB)).toHaveAttribute('data-panel', 'ready')
  await page.evaluate(() => (location.hash = '#/proyectos/pets'))
  await expect(stopOf(page, 3)).toHaveAttribute('data-panel', 'ready')
  await goTo(page, 4)
  await page.goBack()
  await page.waitForTimeout(600)
  expect(await address(page)).toBe('?lang=es#/proyectos/chatbot-rag')
  await expect(stopOf(page, 2)).not.toHaveAttribute('data-panel', 'ready')
})

for (const when of ['before the effects arrive', 'while the page is being taken there']) {
  test(`whoever leaves that address ${when} is not taken to its stop`, async ({ page }) => {
    const isHeld = when === 'before the effects arrive'
    let arrive = () => {}
    if (isHeld) {
      const held = new Promise((done) => (arrive = done))
      await page.route(/assets\/workEffects-.*\.js/, async (route) => {
        await held
        await route.continue()
      })
    }
    await page.setViewportSize(TOUR)
    await page.goto(`${START}#/proyectos/pets`)
    if (!isHeld) await page.waitForFunction(() => document.querySelector('[data-tech="react"]').hasAttribute('aria-pressed'), null, { polling: 'raf' })
    await page.locator('header a[href="#contacto"]').first().evaluate((link) => link.click())
    const top = () => page.locator('#contacto').evaluate((el) => Math.round(el.getBoundingClientRect().top))
    if (isHeld) await expect.poll(top).toBe(0)
    arrive()
    await started(page)
    await page.waitForTimeout(1000)
    expect(Math.abs(await top())).toBeLessThanOrEqual(2)
  })
}

test('without the effects, which do not load, a window takes to its card all the same, each time', async ({ page }) => {
  await page.route(/assets\/workEffects-.*\.js/, (route) => route.abort())
  await page.setViewportSize(TOUR)
  await page.goto(START)
  await expect(page.locator('[data-work]')).not.toHaveAttribute('data-mode', /./)
  for (let time = 0; time < 2; time++) {
    await project(page, 'pets').scrollIntoViewIfNeeded()
    await project(page, 'pets').click()
    await expect(stopOf(page, 3).getByRole('heading')).toBeInViewport()
    await expect(stopOf(page, 0).getByRole('heading')).not.toBeInViewport()
  }
  await expect(dialog(page)).toHaveCount(0)
})

for (const size of [{ width: 1024, height: 600 }, { width: 1440, height: 800 }, PHONE, { width: 320, height: 640 }]) {
  test(`the buttons and the note of each project fit in its text, at ${size.width} px`, async ({ page }) => {
    await open(page, { size })
    for (const i of [0, 1, 2, 3, 4]) {
      const stop = stopOf(page, i)
      if (size.width >= 1024) await goTo(page, i)
      const buttons = stop.locator('.panel-buttons a')
      // The first one is the main one, whatever it is.
      await expect(buttons.first()).toHaveCSS('background-color', LIME)
      for (const other of (await buttons.all()).slice(1)) await expect(other).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
      const note = stop.locator('.panel-note')
      await expect(note).toHaveCount([0, 1, 1, 0, 1][i])
      const fits = await stop.evaluate((el) => {
        const box = (one) => one.getBoundingClientRect()
        const [panel, last] = [box(el.querySelector('.panel')), box(el.querySelector('.panel').lastElementChild)]
        return [...el.querySelectorAll('.panel-buttons a, .panel-note')].every((one) => box(one).left >= panel.left - 0.5 && box(one).right <= panel.right + 0.5) && (getComputedStyle(el).position !== 'absolute' || last.bottom <= innerHeight)
      })
      expect(fits, IDS[i]).toBe(true)
      if (await note.count()) {
        await expect(note).toHaveCSS('opacity', '1')
        const letter = (one) => one.evaluate((el) => Number.parseFloat(getComputedStyle(el).fontSize))
        expect(await letter(note)).toBeLessThan(await letter(stop.locator('.panel-points li').first()))
        const [under, above] = [await note.boundingBox(), await stop.locator('.panel-buttons').boundingBox()]
        expect(under.y - above.y - above.height).toBeGreaterThanOrEqual(0)
        expect(under.y - above.y - above.height).toBeLessThanOrEqual(16)
      }
    }
  })
}

for (const size of [{ width: 1024, height: 600 }, { width: 1440, height: 800 }, { width: 2560, height: 1271 }, PHONE, { width: 320, height: 640 }]) {
  test(`each capture of the lab says its name with nobody over it, at ${size.width} px`, async ({ page }) => {
    for (const [lang, names] of [['es', ['YOLO', 'Email Automation', 'Domótica', 'Iris']], ['en', ['YOLO', 'Email Automation', 'Smart Home', 'Iris']]]) {
      await page.setViewportSize(size)
      await page.goto(`/PortFolio/?lang=${lang}`)
      await started(page)
      if (size.width >= 1024) await goTo(page, LAB)
      for (const [i, slug] of SHOTS.entries()) {
        const label = shotOf(page, slug).locator('.shot-name')
        await label.scrollIntoViewIfNeeded()
        await expect(label).toHaveText(names[i])
        // Nothing over it, as the code of the compilation: what is at its centre is its own link.
        const { isOnTop, fits, letter } = await label.evaluate((el) => {
          const [box, shot] = [el, el.closest('[data-shot-of]')].map((one) => one.getBoundingClientRect())
          const at = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)
          return {
            isOnTop: at === el,
            fits: box.left >= shot.left && box.right <= shot.right && box.top >= shot.top && box.bottom <= shot.bottom && el.scrollWidth <= el.clientWidth,
            letter: Number.parseFloat(getComputedStyle(el).fontSize),
          }
        })
        expect([isOnTop, fits], `${slug} (${lang})`).toEqual([true, true])
        expect(letter).toBeGreaterThanOrEqual(11)
      }
    }
  })
}

test('a capture of the lab opens its case, and has a lime frame under the cursor or with the focus', async ({ page }) => {
  await open(page)
  await goTo(page, LAB)
  const frame = (slug) => shotOf(page, slug).evaluate((el) => {
    const { borderTopWidth, borderTopColor, opacity } = getComputedStyle(el, '::after')
    return Number.parseFloat(borderTopWidth) >= 1 && opacity === '1' ? borderTopColor : null
  })
  await page.mouse.move(2, 400)
  for (const slug of SHOTS) expect(await frame(slug), slug).toBeNull()
  await shotOf(page, 'domotica-llm').hover()
  await expect.poll(() => frame('domotica-llm')).toBe(LIME)
  expect(await frame('yolo')).toBeNull()
  await page.mouse.move(2, 400)
  await expect.poll(() => frame('domotica-llm')).toBeNull()
  // From the last name of the text, the keyboard goes along the captures.
  await stopOf(page, LAB).getByRole('link', { name: 'Iris', exact: true }).focus()
  for (const slug of SHOTS) {
    await page.keyboard.press('Tab')
    await expect(shotOf(page, slug)).toBeFocused()
    await expect.poll(() => frame(slug), { message: slug }).toBe(LIME)
  }
  await page.keyboard.press('Enter')
  await expect(dialog(page)).toHaveAccessibleName('Iris ML Prediction')
  expect(await address(page)).toBe('?lang=es#/proyectos/iris-ml')
})

test('the captures of the lab are out of reach while its window is not there', async ({ page }) => {
  await open(page)
  await goTo(page, 1)
  const link = page.locator('[data-shot-of="yolo"] a')
  await link.evaluate((el) => el.focus())
  await expect(link).not.toBeFocused()
  await link.evaluate((el) => el.click())
  await page.waitForTimeout(300)
  expect(await address(page)).toBe('?lang=es')
  await expect(dialog(page)).toHaveCount(0)
})
