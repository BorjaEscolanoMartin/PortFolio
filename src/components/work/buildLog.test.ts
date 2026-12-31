import { beforeEach, expect, it } from 'vitest'
import { ui } from '../../i18n/ui'
import { buildLog } from './buildLog'

let log: HTMLElement
const status = () => log.querySelector('[data-log-status]')!.textContent

beforeEach(() => {
  log = document.createElement('div')
  log.innerHTML = '<p><span data-log-status>100% · ✓ compilado</span></p>'
})

it.each([
  ['es', '0% · compilando…', '54% · compilando…', '100% · ✓ compilado · pasa el cursor para ver el código', '100% · ✓ compilado'],
  ['en', '0% · compiling…', '54% · compiling…', '100% · ✓ compiled · hover to see the code', '100% · ✓ compiled'],
] as const)('says how much is built, and at the end that there is code under the cursor, if there is (%s)', (lang, start, half, hover, plain) => {
  const texts = ui[lang].work
  const build = buildLog(log)
  build.show(0, texts, true)
  expect(status()).toBe(start)
  build.show(0.54, texts, true)
  expect(status()).toBe(half)
  expect(log.style.getPropertyValue('--built')).toBe('0.54')
  build.show(1, texts, true)
  expect(status()).toBe(hover)
  build.show(1, texts, false)
  expect(status()).toBe(plain)
})

it('never says 100% before the end', () => {
  const build = buildLog(log)
  build.show(0.999, ui.es.work, true)
  expect(status()).toBe('99% · compilando…')
})

it('leaves the page as it was', () => {
  const build = buildLog(log)
  const before = log.outerHTML
  build.show(0.3, ui.es.work, true)
  expect(log.outerHTML).not.toBe(before)
  build.destroy()
  expect(log.outerHTML).toBe(before)
})
