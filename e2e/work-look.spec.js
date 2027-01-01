import { expect, test } from '@playwright/test'

// The look of the constellation, as approved by the user (docs/plans/rediseno-trabajo.md, U12): its
// measures, and that everything fits, also during a selection. Where they differ, the captures of the
// final design are the rule (U18).

const SIZES = [[1024, 600], [1366, 650], [1920, 1000], [2560, 1271]]
const LIME = 'rgb(163, 230, 53)'
const DARK = 'rgb(10, 10, 11)'
const clamp = (min, value, max) => Math.min(max, Math.max(min, value))
/** The height of the chapter's bar, on top, which leaves the rest free. */
const barOf = (width) => clamp(72, width * 0.038, 96)

const stars = (page) => page.locator('[data-constellation]')
const tech = (page, id) => page.locator(`[data-tech="${id}"]`)
const css = (locator, ...names) =>
  locator.evaluate((el, names) => Object.fromEntries(names.map((name) => [name, getComputedStyle(el).getPropertyValue(name)])), names)
const px = async (locator, name) => Number.parseFloat((await css(locator, name))[name])

/** Opens the chapter with everything in its place: its entry moves the pieces. */
async function open(page, { width, height, lang = 'es' }) {
  await page.setViewportSize({ width, height })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto(`/PortFolio/?lang=${lang}`)
  await expect(tech(page, 'react')).toHaveAttribute('aria-pressed', 'false')
  await page.evaluate(() => document.fonts.ready)
  await page.evaluate(() => document.querySelector('[data-constellation]').scrollIntoView({ behavior: 'instant', block: 'end' }))
}

/** The farthest that a line ends from the centre of the dot of its technology, in pixels. */
const farthestLine = (page) =>
  stars(page).evaluate((root) => {
    const origin = root.getBoundingClientRect()
    return Math.max(...[...root.querySelectorAll('svg line')].map((line) => {
      const dot = root.querySelector(`[data-tech="${line.dataset.lineTech}"] [data-tech-dot]`).getBoundingClientRect()
      return Math.hypot(
        Number(line.getAttribute('x2')) - (dot.x + dot.width / 2 - origin.x),
        Number(line.getAttribute('y2')) - (dot.y + dot.height / 2 - origin.y),
      )
    }))
  })

/** What touches something that it should not, or goes out of its place. */
const crowded = (page) =>
  stars(page).evaluate((root) => {
    const found = []
    /** Of the text itself: a title is as wide as its area. */
    const textBox = (el) => {
      const range = document.createRange()
      range.selectNodeContents(el)
      return range.getBoundingClientRect()
    }
    const name = (el) => el.textContent.trim()
    const areas = [...root.querySelectorAll('[data-galaxy]')]
    for (const [i, area] of areas.entries()) {
      const end = i + 1 < areas.length ? areas[i + 1].getBoundingClientRect().left - 6 : root.getBoundingClientRect().right
      for (const el of area.querySelectorAll('.star-name, .galaxy-title')) {
        if (textBox(el).right > end) found.push(`${name(el)}: ${Math.round(textBox(el).right - end)} px too long`)
      }
      const title = area.querySelector('.galaxy-title')
      if (textBox(title).height > 1.6 * Number.parseFloat(getComputedStyle(title).fontSize)) found.push(`${name(title)} takes two lines`)
    }
    // The dot of a technology that many projects use must not reach its name.
    for (const star of root.querySelectorAll('[data-tech]')) {
      const [dot, text] = [star.querySelector('[data-tech-dot]'), star.querySelector('.star-name')]
      if (dot.getBoundingClientRect().right + 1 > text.getBoundingClientRect().left) found.push(`the dot of ${name(star)} is over it`)
    }
    for (const frame of root.querySelectorAll('.window')) {
      const box = frame.getBoundingClientRect()
      const text = textBox(frame.querySelector('.window-label'))
      if (text.right > box.right + 0.5 || text.left < box.left - 0.5) found.push(`${name(frame)} does not fit under its window`)
    }
    const under = Math.max(...[...root.querySelectorAll('[data-tech]')].map((el) => el.getBoundingClientRect().bottom))
    if ([...root.querySelectorAll('.window')].some((el) => el.getBoundingClientRect().top < under)) found.push('the row is over the stack')
    return found
  })

const places = (page) => page.locator('[data-tech], .window').evaluateAll((els) => els.map((el) => [el.offsetLeft, el.offsetTop, el.offsetHeight]))

for (const lang of ['es', 'en']) {
  for (const [width, height] of SIZES) {
    test(`everything fits at ${width}×${height}, and nothing moves during a selection (${lang})`, async ({ page }) => {
      await open(page, { width, height, lang })
      const free = height - barOf(width)
      expect(await stars(page).evaluate((el) => el.offsetHeight), 'the room under the bar').toBeLessThanOrEqual(free)
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0)
      expect(await crowded(page)).toEqual([])
      await expect(stars(page).locator('svg line')).toHaveCount(67)
      expect(await farthestLine(page)).toBeLessThan(1)
      const rest = await places(page)
      // A long name, the technology that most projects use, and each of the widest counters.
      for (const id of ['cloudflare-workers', 'python', 'docker', 'power-query']) {
        await tech(page, id).click()
        await expect(stars(page)).toHaveAttribute('data-selection', `tech:${id}`)
        expect(await crowded(page), id).toEqual([])
        expect(await places(page), id).toEqual(rest)
        expect(await farthestLine(page), id).toBeLessThan(1)
      }
    })
  }

  for (const width of [860, 900, 960, 1023]) {
    test(`in the narrowest columns the names do not touch and nothing moves during a selection, at ${width} px (${lang})`, async ({ page }) => {
      await open(page, { width, height: 800, lang })
      // The titles can take two lines here: they have the room for it from the start.
      const touching = async () => (await crowded(page)).filter((one) => !one.endsWith('takes two lines'))
      expect(await touching()).toEqual([])
      const rest = await places(page)
      for (const id of ['cloudflare-workers', 'python', 'docker', 'power-query']) {
        await tech(page, id).click()
        await expect(stars(page)).toHaveAttribute('data-selection', `tech:${id}`)
        expect(await touching(), id).toEqual([])
        expect(await places(page), id).toEqual(rest)
        expect(await farthestLine(page), id).toBeLessThan(1)
      }
    })
  }
}

for (const [width, height] of SIZES) {
  test(`the stack grows with the room under the bar, at ${width}×${height}`, async ({ page }) => {
    await open(page, { width, height })
    const free = height - barOf(width)
    const names = clamp(12, free * 0.0165, 16)
    expect(await tech(page, 'vite').evaluate((el) => el.getBoundingClientRect().height)).toBeCloseTo(clamp(24, free * 0.033, 34), 1)
    // One row under the other, with nothing between them.
    const [one, next] = await Promise.all(['vite', 'tailwind'].map((id) => tech(page, id).evaluate((el) => el.getBoundingClientRect().top)))
    expect(next - one).toBeCloseTo(clamp(24, free * 0.033, 34), 1)
    expect(await px(tech(page, 'vite').locator('.star-name'), 'font-size')).toBeCloseTo(names, 1)
    // The main stack is larger, in its letter and in its row.
    expect(await px(tech(page, 'react').locator('.star-name'), 'font-size')).toBeCloseTo(names * 1.42, 1)
    expect(await tech(page, 'react').evaluate((el) => el.getBoundingClientRect().height)).toBeCloseTo(clamp(24, free * 0.033, 34) * 1.34, 1)
    const title = page.locator('.galaxy-title').first()
    expect(await px(title, 'font-size')).toBeCloseTo(width <= 1200 ? 11 : names, 1)
    expect(await px(title, 'margin-bottom')).toBe(10)
    const gap = await stars(page).evaluate((root) => root.querySelector('.windows').getBoundingClientRect().top - root.querySelector('.galaxies').getBoundingClientRect().bottom)
    expect(gap).toBeCloseTo(clamp(14, free * 0.05, 52), 1)
    // The width goes with the room too.
    expect(await stars(page).evaluate((el) => el.getBoundingClientRect().width)).toBeCloseTo(Math.min(width, free * 1.95), 1)
  })

  test(`the stack has four equal columns, the last one as wide as its title, and the margins of the design, at ${width}×${height}`, async ({ page }) => {
    await open(page, { width, height })
    const { root, areas, sway } = await stars(page).evaluate((el) => {
      const plain = (one) => { const { left, right } = one.getBoundingClientRect(); return { left, right } }
      const first = [...el.querySelector('[data-galaxy]').querySelectorAll('[data-tech]')].slice(0, 5).map((one) => one.getBoundingClientRect().left)
      return { root: plain(el), areas: [...el.querySelectorAll('[data-galaxy]')].map(plain), sway: first.map((left) => left - first[0]) }
    })
    expect(areas).toHaveLength(5)
    const wide = areas.map(({ left, right }) => right - left)
    for (const one of wide.slice(0, 4)) expect(one).toBeCloseTo(wide[0], 1)
    expect(wide[4]).toBeCloseTo(clamp(12, (height - barOf(width)) * 0.0165, 16) * 11.9, 1)
    for (const i of [1, 2, 3, 4]) expect(areas[i].left - areas[i - 1].right).toBeCloseTo(24, 1)
    expect(areas[0].left - root.left).toBeCloseTo(Math.max(20, width * 0.03), 1)
    expect(root.right - areas[4].right).toBeCloseTo(Math.max(56, width * 0.03), 1)
    expect(sway).toEqual([0, 12, 24, 8, 0].map((value) => expect.closeTo(value, 1)))
  })

  test(`the last column ends with the window of the lab, and no project moves the columns, at ${width}×${height}`, async ({ page }) => {
    await open(page, { width, height })
    const ends = () => stars(page).evaluate((root) => {
      const range = document.createRange()
      range.selectNodeContents([...root.querySelectorAll('.galaxy-title')].at(-1))
      return [...root.querySelectorAll('.window')].at(-1).getBoundingClientRect().right - range.getBoundingClientRect().right
    })
    const left = await ends()
    expect(left).toBeGreaterThanOrEqual(0)
    // The titles are smaller on a narrow or low window, and the column is not.
    expect(left).toBeLessThanOrEqual(width <= 1200 || height < 650 ? 22 : 3)
    const columns = () => page.locator('[data-galaxy]').evaluateAll((all) => all.map((one) => [one.offsetLeft, one.offsetWidth]))
    const rest = await columns()
    for (const slug of ['tuytu-tech', 'email-automation']) {
      await page.locator(`[data-project="${slug}"]`).hover()
      await expect(stars(page)).toHaveAttribute('data-selection', `project:${slug}`)
      expect(await columns(), slug).toEqual(rest)
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0)
    }
  })

  test(`the windows keep their distance and their shape, at ${width}×${height}`, async ({ page }) => {
    await open(page, { width, height })
    expect(await px(page.locator('.windows'), 'column-gap')).toBeCloseTo(clamp(18, width * 0.036, 84), 0)
    // Straight corners, and under the bar the capture; in the lab, four in the same room.
    const minis = page.locator('[data-mini]')
    await expect(minis).toHaveCount(6)
    for (const mini of await minis.all()) {
      await expect(mini).toHaveCSS('border-top-left-radius', '0px')
      const shape = await mini.evaluate((el) => {
        const { width, height } = el.querySelector('.group-shots, .shot').getBoundingClientRect()
        return width / height
      })
      expect(Math.abs(shape - 1.89)).toBeLessThan(0.03)
    }
  })
}

// On a narrow and tall window, as an iPad Pro upright, the letter does not grow with the height alone.
for (const lang of ['es', 'en']) {
  test(`no column reaches the next one at 1024×1366, nor during a selection (${lang})`, async ({ page }) => {
    await open(page, { width: 1024, height: 1366, lang })
    expect(await px(tech(page, 'vite').locator('.star-name'), 'font-size')).toBeCloseTo(12, 1)
    // The names under the windows, which have a letter of their own, are not part of this.
    const columns = async () => (await crowded(page)).filter((one) => !one.endsWith('does not fit under its window'))
    expect(await columns()).toEqual([])
    const rest = await places(page)
    for (const id of ['cloudflare-workers', 'python', 'docker', 'power-query']) {
      await tech(page, id).click()
      await expect(stars(page)).toHaveAttribute('data-selection', `tech:${id}`)
      expect(await columns(), id).toEqual([])
      expect(await places(page), id).toEqual(rest)
    }
  })
}

for (const lang of ['es', 'en']) {
  for (const [width, height] of [[1024, 1366], [1100, 1400], [1200, 1600]]) {
    test(`on a narrow and tall window each name fits under its own, with its check too, at ${width}×${height} (${lang})`, async ({ page }) => {
      await open(page, { width, height, lang })
      const labels = await page.locator('.windows > li').evaluateAll((items) => items.map((item) => {
        // As the journey leaves it once it has passed.
        item.toggleAttribute('data-passed', true)
        const [frame, label, name, check] = ['.window', '.window-label', '.window-name', '.window-check'].map((one) => item.querySelector(one))
        const text = document.createRange()
        text.selectNodeContents(name)
        const right = Math.max(text.getBoundingClientRect().right, check.getBoundingClientRect().right)
        return {
          room: frame.getBoundingClientRect().right - right,
          check: getComputedStyle(check).visibility,
          lines: new Set([...text.getClientRects()].map(({ top }) => Math.round(top))).size,
          letter: Number.parseFloat(getComputedStyle(label).fontSize),
        }
      }))
      expect(labels).toHaveLength(6)
      for (const [i, { room, check, lines, letter }] of labels.entries()) {
        expect(room, `${i}`).toBeGreaterThanOrEqual(-0.1)
        expect(check).toBe('visible')
        // Only the dashboards, the longest one, take two, as on a small window.
        expect(lines, `${i}`).toBeLessThanOrEqual(i === 4 ? 2 : 1)
        expect(letter).toBeCloseTo(Math.max(12, width * 0.0117), 1)
      }
    })
  }
}

// On a wide and low window the columns are as narrow as on a small one.
for (const lang of ['es', 'en']) {
  for (const [width, height] of [[1280, 500], [1093, 520], [1280, 600], [1920, 600], [1440, 649]]) {
    test(`during a selection no title of an area reaches the next one nor moves its stars, at ${width}×${height} (${lang})`, async ({ page }) => {
      await open(page, { width, height, lang })
      const before = await places(page)
      await tech(page, 'react').click()
      const titles = page.locator('.galaxy-title')
      await expect(titles.last()).toContainText(/0 (de|of) \d/)
      const gaps = await titles.evaluateAll((all) => {
        const boxes = all.map((one) => {
          const text = document.createRange()
          text.selectNodeContents(one)
          return text.getBoundingClientRect()
        })
        return boxes.slice(1).map((box, i) => box.left - boxes[i].right)
      })
      expect(Math.min(...gaps)).toBeGreaterThanOrEqual(8)
      expect(await places(page)).toEqual(before)
    })
  }
}

/** Diameters: main or 2 projects, 12; then by how many use it. */
const DOTS = { vite: 9, 'power-bi': 12, tailwind: 12, postgresql: 14, docker: 16, python: 20 }

for (const [width, height] of [[1366, 650], [390, 844]]) {
  test(`letters, colours and dots at ${width} px`, async ({ page }) => {
    await open(page, { width, height })
    const nameOf = (id) => tech(page, id).locator('.star-name')
    const dotOf = (id) => tech(page, id).locator('[data-tech-dot]')

    expect(await css(nameOf('vite'), 'color', 'font-weight')).toEqual({ color: 'rgb(146, 150, 138)', 'font-weight': '400' })
    expect(await css(nameOf('react'), 'color', 'font-weight')).toEqual({ color: 'rgb(255, 255, 255)', 'font-weight': '700' })
    expect((await css(nameOf('vite'), 'font-family'))['font-family']).toMatch(/^"?JetBrains Mono/)
    expect((await css(nameOf('react'), 'font-family'))['font-family']).toMatch(/^"?Ryver Sans/)
    expect((await px(nameOf('react'), 'font-size')) / (await px(nameOf('vite'), 'font-size'))).toBeCloseTo(1.42, 2)
    // Their exact width: a button rounds each letter to pixels of its own, and the names come out wider.
    for (const id of ['vite', 'react']) await expect(nameOf(id)).toHaveCSS('text-rendering', 'geometricprecision')
    const title = page.locator('.galaxy-title').first()
    expect(await css(title, 'color', 'font-weight')).toEqual({ color: LIME, 'font-weight': '400' })
    expect((await css(title, 'font-family'))['font-family']).toMatch(/^"?JetBrains Mono/)
    expect((await px(title, 'letter-spacing')) / (await px(title, 'font-size'))).toBeCloseTo(0.06)

    // Each dot grows from its centre: the names and the centres stay in line.
    for (const [id, size] of Object.entries(DOTS)) {
      const dot = await dotOf(id).evaluate((el) => {
        const star = el.closest('[data-tech]')
        const [box, own] = [el.getBoundingClientRect(), star.getBoundingClientRect()]
        const text = star.querySelector('.star-name').getBoundingClientRect()
        return { width: box.width, height: box.height, x: box.x + box.width / 2 - own.x, y: box.y + box.height / 2 - own.y - own.height / 2, name: text.x - own.x, colour: getComputedStyle(el).backgroundColor }
      })
      const vite = await dotOf('vite').evaluate((el) => {
        const star = el.closest('[data-tech]')
        return { x: el.getBoundingClientRect().x + 4.5 - star.getBoundingClientRect().x, name: star.querySelector('.star-name').getBoundingClientRect().x - star.getBoundingClientRect().x }
      })
      expect([dot.width, dot.height], id).toEqual([size, size])
      expect(dot.x, id).toBeCloseTo(vite.x, 1)
      expect(dot.name, id).toBeCloseTo(vite.name, 1)
      expect(Math.abs(dot.y), id).toBeLessThanOrEqual(0.5)
      expect(dot.colour, id).toBe(size === 9 ? 'rgb(207, 209, 199)' : LIME)
    }
    // Thin, and apart from the dot. Only the main stack has it.
    const ring = (id) => dotOf(id).evaluate((el) => {
      const { content, borderTopWidth, top } = getComputedStyle(el, '::after')
      return { content, border: Number.parseFloat(borderTopWidth), apart: -Number.parseFloat(top) - Number.parseFloat(borderTopWidth) }
    })
    expect((await ring('react')).border).toBe(1)
    expect((await ring('react')).apart).toBeGreaterThanOrEqual(2)
    expect((await ring('docker')).content).toBe('none')

    // A selection changes the colour of the main stack, never its letter: lit, selected or dim.
    const letter = (id) => css(nameOf(id), 'font-family', 'font-size', 'font-weight', 'letter-spacing')
    const main = ['sql', 'pandas', 'react']
    const letters = await Promise.all(main.map(letter))
    await tech(page, 'pandas').click()
    for (const [id, state] of [['pandas', 'selected'], ['react', 'dim']]) await expect(tech(page, id)).toHaveAttribute('data-state', state)
    expect(await Promise.all(main.map(letter))).toEqual(letters)

    // During a selection, the areas with nothing lit turn grey, and the rest stay.
    await tech(page, 'sql').click()
    await expect(page.locator('[data-galaxy="frontend"] .galaxy-title')).toHaveCSS('color', 'rgb(110, 110, 110)')
    await expect(page.locator('[data-galaxy="data"] .galaxy-title')).toHaveCSS('color', LIME)
    await expect(dotOf('python')).toHaveCSS('background-color', 'rgb(58, 61, 53)')
    await expect(nameOf('python')).toHaveCSS('color', 'rgb(58, 61, 53)')
    await expect(nameOf('sql')).toHaveCSS('color', LIME)
  })
}

test('a window is only its miniature, with its label below', async ({ page }) => {
  await open(page, { width: 1366, height: 650 })
  const pets = page.locator('[data-project="pets"]')
  const mini = pets.locator('[data-mini]')
  await expect(pets).toHaveCSS('border-top-width', '0px')
  await expect(pets).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
  await expect(mini).toHaveCSS('border-top-width', '1px')
  await expect(pets.locator('.window-dots')).toBeVisible()
  await expect(pets.locator('.window-address')).toBeHidden()
  const [frame, label] = [await mini.boundingBox(), await pets.locator('.window-label').boundingBox()]
  expect(label.y).toBeGreaterThanOrEqual(frame.y + frame.height)

  // The selection frames the miniature, not the label.
  await pets.hover()
  await expect(pets).toHaveAttribute('data-state', 'selected')
  await expect(mini).toHaveCSS('border-top-color', LIME)
  await expect(mini).not.toHaveCSS('box-shadow', 'none')
  await expect(pets).toHaveCSS('box-shadow', 'none')
  await tech(page, 'python').hover()
  await expect(page.locator('[data-project-group] [data-mini]')).toHaveCSS('border-top-color', LIME)
})

for (const [width, height] of [[1366, 650], [390, 844]]) {
  test(`the labels at ${width} px: the name in bold, and the number dark on lime`, async ({ page }) => {
    await open(page, { width, height })
    const windows = page.locator('.windows > li')
    const [first, lab] = [windows.first(), windows.last()]
    expect(await css(first.locator('.window-name'), 'font-weight')).toEqual({ 'font-weight': '700' })
    expect((await css(first.locator('.window-name'), 'font-family'))['font-family']).toMatch(/^"?Ryver Sans/)
    for (const [one, background, color] of [[first, LIME, DARK], [lab, 'rgba(0, 0, 0, 0)', LIME]]) {
      expect(await css(one.locator('.window-mark'), 'background-color', 'color', 'font-weight', 'border-top-color')).toEqual({
        'background-color': background, color, 'font-weight': '700', 'border-top-color': LIME,
      })
      expect((await css(one.locator('.window-mark'), 'font-family'))['font-family']).toMatch(/^"?JetBrains Mono/)
    }
    // The ✓ goes after the name, with its room kept: the journey marks the ones already seen.
    const check = first.locator('.window-check')
    await expect(check).toBeHidden()
    const before = await first.locator('.window-label').boundingBox()
    await first.evaluate((el) => el.setAttribute('data-passed', ''))
    await expect(check).toBeVisible()
    await expect(first.locator('.window-number')).toHaveCSS('opacity', '1')
    const [name, mark] = [await first.locator('.window-name').boundingBox(), await check.boundingBox()]
    expect(mark.x).toBeGreaterThanOrEqual(name.x + name.width)
    expect(await first.locator('.window-label').boundingBox()).toEqual(before)
  })
}

/** The first and last columns and rows with something drawn: the boxes of the letters have air of their own. */
const inkOf = (page) =>
  page.locator('.word').evaluate((el) => {
    const range = document.createRange()
    range.selectNodeContents(el)
    const box = range.getBoundingClientRect()
    const style = getComputedStyle(el)
    const margin = 50
    const canvas = document.createElement('canvas')
    canvas.width = Math.ceil(box.width) + margin * 3
    canvas.height = Math.ceil(Number.parseFloat(style.fontSize) * 1.5)
    const context = canvas.getContext('2d', { willReadFrequently: true })
    context.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
    context.letterSpacing = style.letterSpacing
    context.fillText(el.textContent, margin, Number.parseFloat(style.fontSize))
    const { data, width, height } = context.getImageData(0, 0, canvas.width, canvas.height)
    let [first, last, top, bottom] = [width, -1, height, -1]
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        if (data[(y * width + x) * 4 + 3] <= 128) continue
        first = Math.min(first, x)
        last = Math.max(last, x)
        top = Math.min(top, y)
        bottom = Math.max(bottom, y)
      }
    }
    return { left: box.left + first - margin, right: box.left + last + 1 - margin, height: bottom - top + 1 }
  })

/** How many pieces have the word in front of them. */
const coveredByWord = (page) =>
  page.evaluate(() => {
    document.querySelector('.word').style.pointerEvents = 'auto'
    return [...document.querySelectorAll('[data-tech], [data-mini]')].filter((piece) => {
      const { left, top, width, height } = piece.getBoundingClientRect()
      return !piece.contains(document.elementFromPoint(left + width / 2, top + height / 2))
    }).length
  })

for (const [width, height] of SIZES) {
  test(`the word is centred behind the projects, whole, and cut only by the bottom edge, at ${width}×${height}`, async ({ page }) => {
    const heights = []
    for (const [lang, word] of [['es', 'TRABAJO'], ['en', 'WORK']]) {
      await open(page, { width, height, lang })
      const element = page.locator('.word')
      await expect(element).toHaveText(word)
      await expect(element).toHaveCSS('opacity', '0.035')
      const { family, weight, size, line, spacing, box, scene } = await element.evaluate((el) => {
        const style = getComputedStyle(el)
        const plain = (rect) => ({ bottom: rect.bottom, height: rect.height })
        return {
          family: style.fontFamily, weight: style.fontWeight, size: Number.parseFloat(style.fontSize),
          line: Number.parseFloat(style.lineHeight), spacing: Number.parseFloat(style.letterSpacing),
          box: plain(el.getBoundingClientRect()), scene: plain(el.closest('.scene').getBoundingClientRect()),
        }
      })
      expect(family).toMatch(/^"?Ryver Sans/)
      expect(weight).toBe('900')
      expect(line / size).toBeCloseTo(0.8, 2)
      expect(spacing / size).toBeCloseTo(-0.045, 3)

      // The same margin on both sides of the screen, and nothing cut by them.
      const ink = await inkOf(page)
      const screen = await page.evaluate(() => document.documentElement.clientWidth)
      expect(ink.left, word).toBeGreaterThan(0)
      expect(ink.right, word).toBeLessThan(screen)
      expect(Math.abs(ink.left - (screen - ink.right)), `${word}: the two margins`).toBeLessThanOrEqual(2)
      expect(size / screen, 'the size of the design').toBeCloseTo(0.234, 3)
      heights.push(ink.height)

      expect((box.bottom - scene.bottom) / box.height).toBeCloseTo(0.14, 2)
      await expect(page.locator('.scene')).toHaveCSS('overflow-y', 'clip')
      expect(await coveredByWord(page)).toBe(0)
    }
    // WORK has the same letter, not a larger one: it would go up behind the stack.
    expect(Math.abs(heights[1] - heights[0]), 'the two heights').toBeLessThanOrEqual(1)
  })
}

for (const [width, height] of [[1366, 650], [860, 800], [390, 844]]) {
  test(`the title is only for screen readers, and leaves no gap, at ${width} px`, async ({ page }) => {
    await open(page, { width, height })
    const title = page.getByRole('heading', { level: 2, name: 'Stack y proyectos' })
    await expect(title).toHaveCount(1)
    const { width: wide, height: high } = await title.boundingBox()
    expect([wide <= 1, high <= 1]).toEqual([true, true])
    // The chapter starts with the constellation itself, and on mobile with its first row.
    const top = await page.locator('#proyectos').evaluate((el) => el.getBoundingClientRect().top)
    expect((await stars(page).boundingBox()).y - top).toBeCloseTo(0, 0)
    if (width < 860) expect((await page.locator('.window').first().boundingBox()).y - top).toBeLessThanOrEqual(33)
  })
}

/** Opens the chapter in its journey, with the scene pinned before the first stop and its entry seen. */
async function openTour(page, { width, height, lang }) {
  await page.setViewportSize({ width, height })
  await page.goto(`/PortFolio/?lang=${lang}`)
  await expect(page.locator('[data-work]')).toHaveAttribute('data-phase', 'before', { timeout: 10_000 })
  await page.evaluate(() => {
    const top = document.querySelector('[data-work]').getBoundingClientRect().top + window.scrollY
    window.scrollTo({ top: top + 0.2 * innerHeight, behavior: 'instant' })
  })
  await expect(tech(page, 'react').locator('.star-name')).toHaveCSS('opacity', '1')
  await expect.poll(() => page.locator('.window[style*="opacity"]').count(), { timeout: 10_000 }).toBe(0)
  await expect(page.locator('[data-work]')).toHaveAttribute('data-mode', 'tour')
}

for (const lang of ['es', 'en']) {
  for (const [width, height] of SIZES) {
    test(`in the journey everything fits under the bar, at ${width}×${height} (${lang})`, async ({ page }) => {
      await openTour(page, { width, height, lang })
      const bar = await page.locator('.chapter-bar').boundingBox()
      expect(bar).toEqual({ x: 0, y: 0, width, height: expect.closeTo(barOf(width), 1) })
      /** How far the pieces go, up, down and to the right. */
      const reach = () =>
        page.locator('.star-name, .galaxy-title, .mini, .window-label').evaluateAll((els) => ({
          top: Math.min(...els.map((el) => el.getBoundingClientRect().top)),
          right: Math.max(...els.map((el) => el.getBoundingClientRect().right)),
          bottom: Math.max(...els.map((el) => el.getBoundingClientRect().bottom)),
        }))
      const check = async (id) => {
        expect(await crowded(page), id).toEqual([])
        const { top, right, bottom } = await reach()
        expect(top, id).toBeGreaterThanOrEqual(bar.height)
        expect(right, id).toBeLessThanOrEqual(width)
        expect(bottom, id).toBeLessThanOrEqual(height)
        expect(await farthestLine(page), id).toBeLessThan(1)
      }
      await check('at rest')
      const rest = await places(page)
      for (const id of ['cloudflare-workers', 'python', 'docker', 'power-query']) {
        await tech(page, id).click()
        await expect(stars(page)).toHaveAttribute('data-selection', `tech:${id}`)
        await check(id)
        expect(await places(page), id).toEqual(rest)
      }
      const ink = await inkOf(page)
      expect(ink.left).toBeGreaterThan(0)
      expect(Math.abs(ink.left - (width - ink.right)), 'the two margins of the word').toBeLessThanOrEqual(2)
      // Cut by the edge of the screen, as out of the journey.
      const word = await page.locator('.word').boundingBox()
      expect((word.y + word.height - height) / word.height).toBeCloseTo(0.14, 2)
      expect(await coveredByWord(page)).toBe(0)
    })
  }
}

test('on mobile the layout is the one it had: no word, and each project in its box', async ({ page }) => {
  await open(page, { width: 390, height: 844 })
  await expect(page.locator('.word')).toBeHidden()
  const pets = page.locator('[data-project="pets"]')
  await expect(pets).toHaveCSS('border-top-width', '1px')
  await expect(pets.locator('.window-address')).toBeVisible()
  expect(await crowdedOnMobile(page)).toEqual([])
  const rest = await places(page)
  await tech(page, 'docker').click()
  await expect(stars(page)).toHaveAttribute('data-selection', 'tech:docker')
  expect(await places(page), 'nothing moves during a selection').toEqual(rest)
  expect(await px(tech(page, 'vite').locator('.star-name'), 'font-size')).toBeGreaterThanOrEqual(13)
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0)
})
/** Technologies one over another, or out of the screen. */
const crowdedOnMobile = (page) =>
  page.locator('[data-tech]').evaluateAll((els) => {
    const boxes = els.map((el) => ({ name: el.textContent, box: el.getBoundingClientRect() }))
    return boxes.flatMap(({ name, box }, i) => [
      ...(box.right > innerWidth || box.left < 0 ? [`${name} goes out`] : []),
      ...boxes.slice(i + 1).filter((other) => box.right > other.box.left && other.box.right > box.left && box.bottom > other.box.top + 0.5 && other.box.bottom > box.top + 0.5).map((other) => `${name} over ${other.name}`),
    ])
  })
