import { beforeEach, expect, it, vi } from 'vitest'
import { TEXTS } from '../../data/projectCode'
import { codeTrail } from '../../effects/code-trail/code-trail'
import { stopTrail } from './stopTrail'

vi.mock('../../effects/code-trail/code-trail', () => ({ codeTrail: vi.fn() }))

const trail = { destroy: vi.fn(), pause: vi.fn(), resume: vi.fn() }
beforeEach(() => {
  trail.destroy.mockReset()
  vi.mocked(codeTrail).mockReset().mockReturnValue(trail)
})

function newStop(html: string) {
  const stop = document.createElement('article')
  stop.innerHTML = html
  return stop
}
const ONE = '<div data-trail><div data-code="Tuytu"><img></div></div>'

it('makes the trail over the capture when it is shown, once, with its code and never on its own', () => {
  const stop = newStop(ONE)
  const made = stopTrail(stop)
  expect(codeTrail).not.toHaveBeenCalled()
  made.show(true)
  made.show(true)
  expect(codeTrail).toHaveBeenCalledExactlyOnceWith(stop.querySelector('[data-trail]'), { code: TEXTS.Tuytu, ghostMaxPasses: 0 })
  expect(stop.querySelector('[data-trail]')!.getAttribute('data-trail')).toBe('on')
})

it('destroys it when it is no longer shown, and makes another one the next time', () => {
  const stop = newStop(ONE)
  const made = stopTrail(stop)
  made.show(false)
  expect(trail.destroy).not.toHaveBeenCalled()
  made.show(true)
  made.show(false)
  expect(trail.destroy).toHaveBeenCalledTimes(1)
  expect(stop.querySelector('[data-trail]')!.getAttribute('data-trail')).toBe('')
  made.show(true)
  expect(codeTrail).toHaveBeenCalledTimes(2)
  made.destroy()
  made.destroy()
  expect(trail.destroy).toHaveBeenCalledTimes(2)
})

it('makes none in the lab, whose captures share the window', () => {
  const made = stopTrail(newStop('<div><div data-code="Yolo"><img></div><div data-code="IrisMlPrediction"><img></div></div>'))
  made.show(true)
  made.destroy()
  expect(codeTrail).not.toHaveBeenCalled()
})
