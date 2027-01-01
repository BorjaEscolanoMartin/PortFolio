import { expect, test } from '@playwright/test'

// The open project, as in the approved design (docs/plans/rediseno-trabajo.md, U17 to U22).

const REST = 0.74
const SIZES = [[1440, 800], [1024, 600], [2560, 1271]]
const LIME = 'rgb(163, 230, 53)'
const GREY = 'rgb(162, 166, 152)'
const clamp = (min, value, max) => Math.min(max, Math.max(min, value))
/** The measures of the design: the height of the chapter's bar, and the unit of the open project. */
const unitsOf = (width, height) => {
  const bar = clamp(72, width * 0.038, 96)
  return { bar, u: Math.min(width / 1280, (height - bar) / 640) }
}

const stopOf = (page, i) => page.locator('[data-tour-stop]').nth(i)
const css = (locator, name, pseudo) => locator.evaluate((el, [name, pseudo]) => getComputedStyle(el, pseudo).getPropertyValue(name), [name, pseudo])
const px = async (locator, name) => Number.parseFloat(await css(locator, name))

async function open(page, { width = 1440, height = 800, lang = 'es' } = {}) {
  await page.setViewportSize({ width, height })
  await page.goto(`/PortFolio/?lang=${lang}`)
  await expect(page.locator('[data-work]')).toHaveAttribute('data-phase', /./, { timeout: 10_000 })
  await page.evaluate(() => document.fonts.ready)
}
async function goTo(page, position) {
  await page.evaluate((screens) => {
    const top = document.querySelector('[data-work]').getBoundingClientRect().top + window.scrollY
    window.scrollTo({ top: top + screens * innerHeight, behavior: 'instant' })
    return new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
  }, 0.5 + position * 1.5)
}
/** At the rest of a stop, with everything in. */
async function rest(page, i) {
  await goTo(page, i + REST)
  const stop = stopOf(page, i)
  await expect(stop).toHaveAttribute('data-panel', 'ready')
  await expect(stop.locator('[data-window]')).toHaveAttribute('data-state', 'open')
  await expect(stop.locator('.panel-buttons, .panel-points').last()).toHaveCSS('opacity', '1')
  await expect(stop.locator('[data-line]')).toHaveCSS('opacity', '1')
  await expect(stop.locator('[data-block-reveal-cover]')).toHaveCount(0)
  return stop
}

for (const [width, height] of SIZES) {
  test(`has the measures of the design at ${width}×${height}`, async ({ page }) => {
    await open(page, { width, height })
    const { bar, u } = unitsOf(width, height)
    const left = (width - 1280 * u) / 2
    const top = bar + (height - bar - 640 * u) / 2
    for (const i of [1, 4, 5]) {
      const stop = await rest(page, i)
      const panel = await stop.locator('.panel').boundingBox()
      expect(panel.x).toBeCloseTo(left + 48 * u, 0)
      expect(panel.y).toBeCloseTo(top + 76 * u, 0)
      expect(panel.width).toBeCloseTo(440 * u, 0)
      const big = await stop.locator('[data-window]').boundingBox()
      expect(big.x).toBeCloseTo(left + 520 * u, 0)
      expect(big.y).toBeCloseTo(top + 76 * u, 0)
      expect(big.width).toBeCloseTo(680 * u, 0)
      const shots = await stop.locator('.big-shots').boundingBox()
      expect(Math.abs(shots.width / shots.height - 1.89)).toBeLessThan(0.02)

      const sizes = {
        '.panel-number': 120 * u, h3: (i === 4 ? 48 : 56) * u, '.panel-line': Math.max(14, 17 * u),
        '.panel-points li': Math.max(13, 15 * u), '.big-bar': Math.max(11, 12 * u), '.log': Math.max(12, 13 * u), '.log-stack': 11.5 * Math.max(1, u),
        ...(i === 5 ? {} : { '.panel-buttons a': Math.max(12, 14 * u) }),
      }
      for (const [selector, size] of Object.entries(sizes)) expect(await px(stop.locator(selector).first(), 'font-size'), selector).toBeCloseTo(size, 1)
      if (i !== 5) expect((await stop.locator('.panel-buttons a').first().boundingBox()).height).toBeCloseTo(Math.max(36, 44 * u), 0)
      expect((await stop.locator('.big-bar').boundingBox()).height).toBeCloseTo(34 * u, 0)
      expect((await stop.locator('.log').boundingBox()).y - big.y - big.height).toBeCloseTo(14 * u, 0)

      // Nothing goes out of its column, nor under the screen, and no area takes two lines.
      const reach = (selector) => stop.locator(selector).evaluate((el) => {
        const boxes = []
        const texts = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
        while (texts.nextNode()) {
          // What is only for screen readers takes no room.
          if (texts.currentNode.parentElement.closest('.sr-only')) continue
          const range = document.createRange()
          range.selectNodeContents(texts.currentNode)
          boxes.push(...[...range.getClientRects()].filter((box) => box.width > 0))
        }
        return { right: Math.max(...boxes.map((box) => box.right)), bottom: Math.max(...boxes.map((box) => box.bottom)) }
      })
      const [texts, log] = [await reach('.panel'), await reach('.log')]
      expect(texts.right).toBeLessThanOrEqual(panel.x + panel.width + 0.5)
      expect(log.right).toBeLessThanOrEqual(big.x + big.width + 0.5)
      expect(Math.max(texts.bottom, log.bottom)).toBeLessThanOrEqual(height)
      // Its progress goes beside its blocks, and the line breaks where the design does.
      const rows = (selector) => stop.locator(selector).evaluate((el) => {
        const boxes = [...el.children].map((one) => one.getBoundingClientRect())
        return boxes.length > 0 && boxes.every((box) => box.top < boxes[0].bottom && box.bottom > boxes[0].top)
      })
      expect(await rows('.log-progress'), 'the progress beside its blocks').toBe(true)
      if (i === 1) {
        const line = stop.locator('.panel-line')
        expect(Math.round((await line.boundingBox()).height / (await px(line, 'line-height'))), 'lines of its text').toBe(3)
      }
      const lines = await stop.locator('.log-area').evaluateAll((all) => all.map((area) => {
        const range = document.createRange()
        range.selectNodeContents(area)
        return new Set([...range.getClientRects()].map((box) => Math.round(box.top))).size
      }))
      expect(lines).toEqual(lines.map(() => 1))
      expect(lines.length).toBeGreaterThan(0)
    }
  })
}

test('has the letters, the colours and the straight corners of the design', async ({ page }) => {
  await open(page)
  const stop = await rest(page, 1)
  const has = async (selector, styles) => {
    for (const [name, value] of Object.entries(styles)) {
      const actual = await css(stop.locator(selector).first(), name)
      if (value instanceof RegExp) expect(actual, `${selector}: ${name}`).toMatch(value)
      else expect(actual, `${selector}: ${name}`).toBe(value)
    }
  }
  const [sans, mono] = [/^"?Ryver Sans/, /^"?JetBrains Mono/]
  await has('.panel-number', { 'font-family': sans, 'font-weight': '900', color: LIME })
  await has('h3', { 'font-family': sans, 'font-weight': '700', color: 'rgb(242, 242, 236)' })
  await has('.panel-line', { 'font-family': mono, color: 'rgb(232, 233, 226)' })
  await has('.panel-points li', { 'font-family': sans, color: 'rgb(207, 209, 199)' })
  await has('.panel-buttons a:nth-child(1)', { 'font-family': mono, 'font-weight': '700', 'text-transform': 'uppercase', 'border-top-left-radius': '2px', 'background-color': LIME, color: 'rgb(10, 10, 11)' })
  await has('.panel-buttons a:nth-child(2)', { 'background-color': 'rgba(0, 0, 0, 0)', color: LIME, 'border-top-color': LIME })
  await has('[data-window]', { 'border-top-left-radius': '0px', 'border-top-color': 'rgb(44, 47, 38)', 'background-color': 'rgb(11, 13, 9)' })
  await has('.big-bar', { 'font-family': mono, color: GREY })
  await has('.log-area > :first-child', { color: GREY })
  await has('.log-area > :nth-child(2)', { color: LIME })
  const dots = stop.locator('.big-dots > *')
  await expect(dots).toHaveCount(3)
  expect(await dots.evaluateAll((all) => all.map((dot) => getComputedStyle(dot).backgroundColor))).toEqual([LIME, 'rgb(58, 61, 51)', 'rgb(58, 61, 51)'])
  // All of them leave the site, and have an arrow; neither it nor the ">" is read.
  const arrows = await stop.locator('.panel-buttons a').evaluateAll((all) => all.map((link) => getComputedStyle(link, '::after').content))
  expect(arrows).toEqual(['"↗" / ""', '"↗" / ""'])
  expect(await css(stop.locator('.panel-points li').first(), 'content', '::before')).toBe('">" / ""')
  await expect(page.locator('.work')).toHaveCSS('background-color', 'rgb(10, 10, 11)')
  // Those colours are the chapter's: the rest of the page keeps its own.
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--color-bg').trim())).toBe('#0b0d09')
  // The capture is cropped from below.
  await has('[data-code] img', { 'object-fit': 'cover', 'object-position': '50% 0%' })
})

test('has the spaces of the design between letters, lines and pieces', async ({ page }) => {
  await open(page)
  const { u } = unitsOf(1440, 800)
  const stop = await rest(page, 1)
  /** A length over the size of the letter. */
  const inEms = async (selector, name) => (await px(stop.locator(selector).first(), name)) / (await px(stop.locator(selector).first(), 'font-size'))
  for (const [selector, letter, line] of [['.panel-number', -0.04, 0.8], ['h3', -0.02, 1], ['.panel-line', null, 1.45], ['.panel-points li', null, 1.4], ['.panel-buttons a', 0.06, null], ['.log', null, 1.6]]) {
    if (letter !== null) expect(await inEms(selector, 'letter-spacing'), selector).toBeCloseTo(letter, 3)
    if (line !== null) expect(await inEms(selector, 'line-height'), selector).toBeCloseTo(line, 2)
  }
  expect(await px(stop.locator('.panel'), 'row-gap')).toBeCloseTo(12 * u, 1)
  expect(await px(stop.locator('.panel-points'), 'row-gap')).toBeCloseTo(8 * u, 1)
  for (const dot of await stop.locator('.big-dots > *').all()) {
    const box = await dot.boundingBox()
    expect([box.width, box.height].map((side) => Math.abs(side - 8 * u) < 0.1)).toEqual([true, true])
  }
  await expect(stop.locator('.log-prompt')).toHaveCSS('color', LIME)
  await expect(stop.locator('.log-prompt')).toHaveText('$')

  const lab = await rest(page, 5)
  const cells = await lab.locator('.big-shot').evaluateAll((all) => all.map((one) => one.getBoundingClientRect().toJSON()))
  expect(cells).toHaveLength(4)
  const [first, second, third] = cells
  expect(second.top).toBeCloseTo(first.top, 1)
  expect(third.left).toBeCloseTo(first.left, 1)
  expect(second.left - first.right).toBeCloseTo(2, 1)
  expect(third.top - first.bottom).toBeCloseTo(2, 1)
})

test('the texts of the panel come in one after another and leave together, with the log only of its stop', async ({ page }) => {
  await open(page)
  const stop = stopOf(page, 1)
  const styles = (selector) => stop.locator(selector).evaluate((el) => {
    const { opacity, translate, transitionDuration, transitionDelay } = getComputedStyle(el)
    return { opacity, translate, duration: transitionDuration.split(', ')[0], delay: transitionDelay.split(', ')[0] }
  })
  await goTo(page, 1.1)
  await expect(stop).toHaveAttribute('data-panel', 'hidden')
  for (const selector of ['.panel-number', '.panel-line', '.panel-points']) {
    expect(await styles(selector), selector).toEqual({ opacity: '0', translate: '0px 14px', duration: '0.16s', delay: '0s' })
  }
  await goTo(page, 1.5)
  await expect(stop).toHaveAttribute('data-panel', 'shown')
  for (const [selector, delay] of [['.panel-number', '0s'], ['.panel-line', '0.16s'], ['.panel-points', '0.24s']]) {
    await expect(stop.locator(selector)).toHaveCSS('opacity', '1')
    expect(await styles(selector), selector).toEqual({ opacity: '1', translate: 'none', duration: '0.36s', delay })
  }
  await expect(stop.locator('.panel-buttons')).toHaveCSS('opacity', '0')
  const logs = () => page.locator('[data-log]').evaluateAll((all) => all.map((log) => getComputedStyle(log).opacity))
  await expect.poll(logs).toEqual(['0', '1', '0', '0', '0', '0'])
  await goTo(page, 1 + REST)
  await expect(stop.locator('.panel-buttons')).toHaveCSS('opacity', '1')
  await goTo(page, 1.98)
  await expect.poll(logs).toEqual(['0', '0', '0', '0', '0', '0'])
})

for (const width of [390, 900]) {
  test(`out of the journey the pieces go in one column, at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    await page.goto('/PortFolio/?lang=es')
    await expect(page.locator('[data-work]')).toHaveAttribute('data-mode', 'flow', { timeout: 10_000 })
    await page.evaluate(() => document.fonts.ready)
    const stop = stopOf(page, 1)
    // All of them at once: nothing can move between two measures.
    const pieces = await stop.evaluate((el) => ['.panel-number', 'h3', '.panel-line', '.panel-points', '.panel-buttons', '[data-window]', '.log-progress', '[data-stack]'].map((selector) => {
      const box = el.querySelector(selector)?.getBoundingClientRect()
      return { selector, box: box ? { top: box.top, bottom: box.bottom, left: box.left } : null }
    }))
    expect(pieces.filter(({ box }) => box === null).map(({ selector }) => selector), 'missing').toEqual([])
    for (const [i, { selector, box }] of pieces.entries()) {
      expect(box.left, selector).toBeCloseTo(pieces[0].box.left, 0)
      if (i > 0) expect(box.top, selector).toBeGreaterThanOrEqual(pieces[i - 1].box.bottom - 0.5)
    }
    await expect(stop.locator('[data-log-status]')).toHaveText('100% · ✓ compilado')
    await expect(page.locator('[data-cursor]')).toHaveCount(0)

    // The lab, as in the journey: four cells of the same size, 2 px apart, cropped from below.
    const lab = stopOf(page, 5)
    const cells = await lab.locator('img').evaluateAll((all) => all.map((img) => {
      const { left, top, right, bottom, width, height } = img.getBoundingClientRect()
      return { left, top, right, bottom, width, height, fit: getComputedStyle(img).objectFit, position: getComputedStyle(img).objectPosition }
    }))
    expect(cells).toHaveLength(4)
    for (const cell of cells) {
      expect(cell.width).toBeCloseTo(cells[0].width, 1)
      expect(cell.height).toBeCloseTo(cells[0].height, 1)
      expect(Math.abs(cell.width / cell.height - 1.89)).toBeLessThan(0.02)
      expect([cell.fit, cell.position]).toEqual(['cover', '50% 0%'])
    }
    expect(cells[1].left - cells[0].right).toBeCloseTo(2, 1)
    expect(cells[2].top - cells[0].bottom).toBeCloseTo(2, 1)
  })
}

for (const [width, cells] of [[1440, 32], [1251, 32], [1250, 20], [1024, 20]]) {
  test(`the log has ${cells} blocks at ${width} px, whole ones, and they fill with the capture`, async ({ page }) => {
    await open(page, { width, height: 700 })
    const stop = stopOf(page, 1)
    const blocks = stop.locator('.log-blocks')
    const lit = () => blocks.evaluate((el) => {
      const right = Number.parseFloat(/inset\(0(?:px)? ([\d.]+)%?/.exec(getComputedStyle(el, '::after').clipPath)?.[1] ?? '0')
      return 1 - right / 100
    })
    // Half of the compilation, as in tour-position.ts.
    await goTo(page, 1 + 0.34 + 0.28 * 0.54)
    await expect(stop.locator('[data-log-status]')).toHaveText('54% · compilando…')
    expect(await lit()).toBeCloseTo(Math.round(0.54 * cells) / cells, 3)
    const letter = await blocks.evaluate((el) => {
      const probe = document.createElement('span')
      probe.textContent = '0'.repeat(100)
      el.parentElement.append(probe)
      const one = probe.getBoundingClientRect().width / 100
      probe.remove()
      return one
    })
    expect((await blocks.boundingBox()).width / letter).toBeCloseTo(cells, 1)
    await goTo(page, 1 + REST)
    await expect(stop.locator('[data-log-status]')).toHaveText('100% · ✓ compilado · pasa el cursor para ver el código')
    expect(await lit()).toBe(1)
  })
}

test('the line is typed in its place: nothing moves, from the first letter to the last', async ({ page }) => {
  await open(page)
  await goTo(page, 1.2)
  const stop = stopOf(page, 1)
  await page.evaluate(() => {
    const stop = document.querySelectorAll('[data-tour-stop]')[1]
    window.seen = []
    const note = () => {
      const cursor = stop.querySelector('[data-cursor]')
      if (cursor) {
        const [line, points] = [stop.querySelector('[data-line]'), stop.querySelector('.panel-points')]
        // Where each line of the text ends; only of the text, not of the cursor.
        const ends = {}
        const texts = document.createTreeWalker(line, NodeFilter.SHOW_TEXT)
        while (texts.nextNode()) {
          const range = document.createRange()
          range.selectNodeContents(texts.currentNode)
          for (const box of range.getClientRects()) if (box.width > 0) ends[Math.round(box.bottom)] = Math.round(Math.max(ends[Math.round(box.bottom)] ?? 0, box.right))
        }
        window.seen.push({ typed: cursor.previousSibling?.textContent.length ?? 0, height: line.offsetHeight, points: points.offsetTop, ends: Object.values(ends).join() })
      }
      requestAnimationFrame(note)
    }
    note()
  })
  await goTo(page, 1 + REST)
  // Typed to the end, with the cursor after it.
  await expect.poll(() => stop.locator('[data-line]').evaluate((el) => el.querySelector('[data-cursor]')?.nextSibling === null)).toBe(true)
  const seen = await page.evaluate(() => window.seen)
  expect(new Set(seen.map(({ typed }) => typed)).size).toBeGreaterThan(5)
  expect(new Set(seen.map(({ height, points }) => `${height} ${points}`)).size).toBe(1)
  expect(new Set(seen.map(({ ends }) => ends)).size, 'no word changes its line').toBe(1)
  await expect(stop.locator('[data-cursor]')).toHaveCount(1)
})

test('the cursor over a compiled capture draws the trail, one at a time, and the lab has none', async ({ page }) => {
  await open(page)
  const trails = page.locator('[data-trail] > canvas')
  await goTo(page, 1.4)
  await expect(trails).toHaveCount(0)
  for (const i of [1, 2]) {
    const stop = await rest(page, i)
    await expect(trails).toHaveCount(1)
    await expect(stop.locator('[data-trail] > canvas')).toHaveCount(1)
  }
  const shot = await stopOf(page, 2).locator('[data-trail]').boundingBox()
  const canvas = await trails.boundingBox()
  for (const side of ['x', 'y', 'width', 'height']) expect(canvas[side], side).toBeCloseTo(shot[side], 0)
  // What is under the pointer is seen by the trail, and what is painted changes the picture.
  const clip = { x: shot.x, y: shot.y, width: shot.width, height: shot.height }
  await page.mouse.move(shot.x + shot.width * 0.2, shot.y + shot.height / 2)
  // What the way there has painted fades: the picture is still again.
  let before = await page.screenshot({ clip })
  await expect.poll(async () => {
    const last = before
    before = await page.screenshot({ clip })
    return before.equals(last)
  }, { intervals: [400], timeout: 15_000 }).toBe(true)
  await page.mouse.move(shot.x + shot.width * 0.8, shot.y + shot.height / 2, { steps: 12 })
  await expect.poll(async () => (await page.screenshot({ clip })).equals(before), { intervals: [50] }).toBe(false)
  const lab = await rest(page, 5)
  await expect(trails).toHaveCount(0)
  await expect(lab.locator('[data-log-status]')).toHaveText('100% · ✓ compilado')
})

test('with the animations paused, the line is whole and there is no trail', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('portfolio-pause-animations', 'true'))
  await open(page)
  await goTo(page, 1 + REST)
  const stop = stopOf(page, 1)
  await expect(stop).toHaveAttribute('data-panel', 'ready')
  await expect(stop.locator('[data-log-status]')).toHaveText('100% · ✓ compilado')
  // The trail would come a moment later, once its image has been shown.
  await page.waitForTimeout(800)
  await expect(page.locator('[data-cursor], [data-trail] > canvas')).toHaveCount(0)
})

test('behind the open project the constellation is almost out of sight', async ({ page }) => {
  await open(page)
  await rest(page, 1)
  await expect(page.locator('[data-tour-scene]')).toHaveCSS('opacity', '0.03')
})

test('the names of the lab that open a case are underlined in lime, and show the focus', async ({ page }) => {
  await open(page)
  const lab = await rest(page, 5)
  const link = lab.getByRole('link', { name: 'YOLO', exact: true })
  await expect(link).toHaveCSS('text-decoration-line', 'underline')
  await expect(link).toHaveCSS('text-decoration-color', LIME)
  await expect(link).toHaveCSS('text-decoration-thickness', '1px')
  await expect(link).toHaveCSS('color', 'rgb(207, 209, 199)')
  await page.mouse.click(5, 300)
  await lab.getByRole('link', { name: 'Email Automation', exact: true }).focus()
  await page.keyboard.press('Shift+Tab')
  await expect(link).toBeFocused()
  await expect(link).toHaveCSS('outline-style', 'solid')
  await expect(link).toHaveCSS('outline-color', LIME)
  expect((await link.boundingBox()).height).toBeGreaterThanOrEqual(24)
})

test('at the end of the journey the lines turn green, and only there', async ({ page }) => {
  await open(page)
  const line = page.locator('[data-constellation] > svg line').first()
  await goTo(page, -0.2)
  await expect(line).toHaveCSS('stroke', 'rgb(196, 198, 189)')
  await goTo(page, 6.2)
  await expect(line).toHaveCSS('stroke', 'rgb(123, 163, 47)')
})

test('the miniatures have the labels and the captures of the design', async ({ page }) => {
  for (const [width, height, gap, checkMargin] of [[1440, 800, '8px', '0px'], [1024, 600, '6px', '-3px']]) {
    await open(page, { width, height })
    await goTo(page, -0.2)
    const label = page.locator('.window-label').first()
    await expect(label).toHaveCSS('column-gap', gap)
    await expect(label.locator('.window-check')).toHaveCSS('margin-left', checkMargin)
    const mark = label.locator('.window-mark')
    await expect(mark).toHaveCSS('border-top-left-radius', '0px')
    expect((await px(mark, 'font-size')) / (await px(label, 'font-size'))).toBeCloseTo(0.8, 2)
    // The number beside the middle of the name, in a box of one line and a half of its letter.
    // Both at once: the entry of the constellation may still be moving them.
    const [box, name] = await label.evaluate((el) => ['.window-mark', '.window-name'].map((one) => {
      const { y, height } = el.querySelector(one).getBoundingClientRect()
      return { y, height }
    }))
    expect(box.height).toBeCloseTo(1.5 * (await px(mark, 'font-size')), 0)
    expect(Math.abs(box.y + box.height / 2 - name.y - name.height / 2)).toBeLessThan(1)
    // Its check is drawn, thick: Ryver Sans has none, and each system would put its own.
    const check = await label.locator('.window-check').evaluate((el) => {
      const { width, height, fontSize, backgroundColor, clipPath } = getComputedStyle(el)
      const em = Number.parseFloat(fontSize)
      return { text: el.textContent, colour: backgroundColor, shape: clipPath.split('(')[0], width: Number.parseFloat(width) / em, height: Number.parseFloat(height) / em }
    })
    expect(check).toEqual({ text: '', colour: LIME, shape: 'polygon', width: expect.closeTo(0.71, 2), height: expect.closeTo(0.55, 2) })
    for (const image of await page.locator('[data-mini] img').all()) await expect(image).toHaveCSS('object-position', '50% 50%')
  }
})

test('a technology of the lab lights its window with no halo, as any other', async ({ page }) => {
  await open(page)
  await goTo(page, -0.2)
  await page.locator('[data-tech="python"]').click()
  const group = page.locator('[data-project-group]')
  await expect(group).toHaveAttribute('data-state', 'lit')
  await expect(group.locator('[data-mini]')).toHaveCSS('border-top-color', LIME)
  await expect(group.locator('[data-mini]')).toHaveCSS('box-shadow', 'none')
})

test('the two dots of each miniature are seen whole', async ({ page }) => {
  await open(page)
  await goTo(page, -0.2)
  for (const dots of await page.locator('[data-mini] .window-dots').all()) {
    const { width, tile, radius } = await dots.evaluate((el) => {
      const style = getComputedStyle(el)
      return { width: el.getBoundingClientRect().width, tile: Number.parseFloat(style.backgroundSize), radius: el.getBoundingClientRect().height / 2 }
    })
    expect(width).toBeCloseTo(tile * 2, 1)
    expect(tile).toBeGreaterThanOrEqual(radius * 2)
  }
})
