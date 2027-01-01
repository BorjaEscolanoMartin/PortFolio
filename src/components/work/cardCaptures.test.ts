import { beforeEach, expect, it, vi } from 'vitest'
import { TEXTS } from '../../data/projectCode'
import { compile } from '../../effects/compile/compile'
import { cardCaptures } from './cardCaptures'

vi.mock('../../effects/compile/compile', () => ({ compile: vi.fn() }))

const made: { pause: ReturnType<typeof vi.fn>; destroy: ReturnType<typeof vi.fn> }[] = []
beforeEach(() => {
  made.length = 0
  vi.mocked(compile).mockReset().mockImplementation(() => {
    const shot = { setCover: vi.fn(), setProgress: vi.fn(), pause: vi.fn(), resume: vi.fn(), destroy: vi.fn() }
    made.push(shot)
    return shot
  })
})

function newStop(...names: string[]) {
  const stop = document.createElement('article')
  stop.innerHTML = names.map((name) => `<div data-code="${name}"></div>`).join('')
  return stop
}
const optionsOf = (i: number) => vi.mocked(compile).mock.calls[i][1]!

it('makes every capture compile on its own when it comes into view, with its code', () => {
  cardCaptures([newStop('Tuytu'), newStop('Yolo', 'IrisMlPrediction')])
  expect(made).toHaveLength(3)
  expect([0, 1, 2].map((i) => [optionsOf(i).trigger, optionsOf(i).code, optionsOf(i).fontSize])).toEqual([
    ['enter', TEXTS.Tuytu, undefined], ['enter', TEXTS.Yolo, 9], ['enter', TEXTS.IrisMlPrediction, 9],
  ])
})

it('pauses and destroys them all', () => {
  const cards = cardCaptures([newStop('Tuytu'), newStop('Pets')])
  expect(made).toHaveLength(2)
  cards.pause()
  for (const { pause } of made) expect(pause).toHaveBeenCalledTimes(1)
  cards.destroy()
  for (const { destroy } of made) expect(destroy).toHaveBeenCalledTimes(1)
})

it('does not compile again a capture already compiled, also if the journey comes in between', () => {
  const stops = [newStop('Tuytu'), newStop('Pets')]
  const cards = cardCaptures(stops)
  expect(made).toHaveLength(2)
  optionsOf(0).onCompiled!()
  cards.destroy()
  vi.mocked(compile).mockClear()
  cardCaptures(stops)
  expect(vi.mocked(compile).mock.calls.map(([shot]) => shot)).toEqual([stops[1].firstElementChild])
})
