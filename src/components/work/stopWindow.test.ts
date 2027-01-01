import { beforeEach, expect, it, vi } from 'vitest'
import { projects } from '../../data/projects'
import { TEXTS } from '../../data/projectCode'
import { compile } from '../../effects/compile/compile'
import { flipWindow } from '../../effects/flip-window/flip-window'
import { stopWindow } from './stopWindow'

// Adapted from lab-efectos' demos/scroll-tour/stop-window.test.ts (1c3fbdb): here the captures are
// prepared apart, later than the window.
vi.mock('../../effects/compile/compile', () => ({ compile: vi.fn() }))
vi.mock('../../effects/flip-window/flip-window', () => ({ flipWindow: vi.fn() }))

const flip = { setProgress: vi.fn(), open: vi.fn(), close: vi.fn(), destroy: vi.fn() }
const newShot = () => ({ setCover: vi.fn(), setProgress: vi.fn(), pause: vi.fn(), resume: vi.fn(), destroy: vi.fn() })
let shots: ReturnType<typeof newShot>[]

beforeEach(() => {
  for (const fn of Object.values(flip)) fn.mockReset()
  shots = [newShot(), newShot(), newShot(), newShot()]
  vi.mocked(flipWindow).mockReset().mockReturnValue(flip)
  const made = vi.mocked(compile).mockReset()
  for (const shot of shots) made.mockReturnValueOnce(shot)
})

/** The window of a stop with these captures. */
function createWindow(...names: string[]) {
  const stop = document.createElement('article')
  stop.innerHTML = `<div data-window>${names.map((name) => `<div data-code="${name}"></div>`).join('')}</div>`
  return stopWindow(stop, document.createElement('span'))
}
const LAB = ['Yolo', 'EmailAutomationMatricula', 'PlataformaDomotica', 'IrisMlPrediction']

it('covers the capture with the code in the part from 0.55 to 0.95 of zoom, and compile is its progress', () => {
  const window = createWindow('Tuytu')
  window.prepare()
  const [shot] = shots
  for (const [zoom, cover] of [[0, 0], [0.55, 0], [0.6, 0.125], [0.75, 0.5], [0.9, 0.875], [0.95, 1], [1, 1]]) {
    window.show({ lit: 1, zoom, compile: 0, passed: false })
    expect(flip.setProgress).toHaveBeenLastCalledWith(zoom)
    expect(shot.setCover.mock.lastCall![0], `at ${zoom}`).toBeCloseTo(cover)
  }
  window.show({ lit: 1, zoom: 1, compile: 0.3, passed: false })
  expect(shot.setProgress).toHaveBeenLastCalledWith(0.3)
  expect(vi.mocked(compile).mock.lastCall![1]!.code).toBe(TEXTS.Tuytu)
})

it('gives the captures of the lab characters of 9 px, and to one on its own the size of the effect', () => {
  createWindow(...LAB).prepare()
  expect(vi.mocked(compile).mock.calls.map(([, options]) => options!.fontSize)).toEqual([9, 9, 9, 9])
  vi.mocked(compile).mockClear().mockReturnValue(newShot())
  createWindow('Tuytu').prepare()
  expect(vi.mocked(compile).mock.calls.map(([, options]) => options!.fontSize)).toEqual([undefined])
})

it('compiles the captures of the lab one a little after another, and all end with compile', () => {
  const window = createWindow(...LAB)
  window.prepare()
  window.show({ lit: 1, zoom: 1, compile: 0.5, passed: false })
  for (const [i, progress] of [0.725, 0.575, 0.425, 0.275].entries()) {
    expect(shots[i].setProgress).toHaveBeenCalled()
    expect(shots[i].setProgress.mock.lastCall![0]).toBeCloseTo(progress)
  }
  window.show({ lit: 1, zoom: 1, compile: 1, passed: false })
  for (const shot of shots) expect(shot.setProgress).toHaveBeenLastCalledWith(1)
})

it('moves the window before its captures are prepared, and prepares them once, where the stop is', () => {
  const window = createWindow('Tuytu')
  window.show({ lit: 1, zoom: 0.75, compile: 0, passed: false })
  expect(flip.setProgress).toHaveBeenLastCalledWith(0.75)
  expect(compile).not.toHaveBeenCalled()
  window.prepare()
  window.prepare()
  expect(compile).toHaveBeenCalledTimes(1)
  expect(shots[0].setCover.mock.lastCall![0]).toBeCloseTo(0.5)
  expect(shots[0].setProgress).toHaveBeenLastCalledWith(0)
})

it('destroys its window and its captures, prepared or not', () => {
  createWindow('Tuytu').destroy()
  expect(flip.destroy).toHaveBeenCalledTimes(1)
  const window = createWindow('Tuytu')
  window.prepare()
  window.destroy()
  expect(flip.destroy).toHaveBeenCalledTimes(2)
  expect(shots[0].destroy).toHaveBeenCalledTimes(1)
})

it('has a code for the capture of every project', () => {
  for (const { image, slug } of projects) expect(TEXTS[/([^/]+)\.webp$/.exec(image)![1]], slug).toBeTruthy()
})
