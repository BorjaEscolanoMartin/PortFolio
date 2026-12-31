import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { typedLine } from './typedLine'

const TEXT = 'Responde preguntas sobre tus PDF.'
let line: HTMLElement

beforeEach(() => {
  vi.useFakeTimers()
  line = document.createElement('p')
  line.innerHTML = `<span>${TEXT}</span>`
})
afterEach(() => vi.useRealTimers())

const cursor = () => line.querySelector('[data-cursor]')
/** What is already typed: what goes before the cursor. */
const typed = () => cursor()?.previousSibling?.textContent ?? ''

it('types two characters each 26 ms, with the whole text in its place from the start', () => {
  typedLine(line).play()
  expect(cursor()).not.toBeNull()
  expect(typed()).toBe('')
  expect(line.textContent).toBe(TEXT)
  vi.advanceTimersByTime(26)
  expect(typed()).toBe('Re')
  vi.advanceTimersByTime(26 * 3)
  expect(typed()).toBe('Responde')
  expect(line.textContent).toBe(TEXT)
  vi.advanceTimersByTime(26 * 13)
  expect(typed()).toBe(TEXT)
  // The cursor stays at the end, and nothing else goes on.
  expect(cursor()?.nextSibling).toBeNull()
  expect(vi.getTimerCount()).toBe(0)
})

it('types it again each time, from the start and with one cursor', () => {
  const typing = typedLine(line)
  typing.play()
  vi.advanceTimersByTime(26 * 5)
  typing.play()
  expect(typed()).toBe('')
  expect(line.querySelectorAll('[data-cursor]')).toHaveLength(1)
  expect(line.textContent).toBe(TEXT)
  expect(vi.getTimerCount()).toBe(1)
})

it('finishes at once, and leaves the line as the page wrote it', () => {
  const typing = typedLine(line)
  const before = line.innerHTML
  typing.play()
  expect(cursor()).not.toBeNull()
  vi.advanceTimersByTime(52)
  typing.finish()
  expect(line.innerHTML).toBe(before)
  expect(vi.getTimerCount()).toBe(0)
})

it('types the text that the page writes in another language, and leaves that one', () => {
  const typing = typedLine(line)
  typing.play()
  vi.advanceTimersByTime(52)
  // The page writes another element, not another text in the same one.
  line.innerHTML = '<span>Answers questions.</span>'
  typing.finish()
  expect(line.innerHTML).toBe('<span>Answers questions.</span>')
  typing.play()
  vi.advanceTimersByTime(26 * 2)
  expect(typed()).toBe('Answ')
  typing.destroy()
  typing.destroy()
  expect(line.innerHTML).toBe('<span>Answers questions.</span>')
  expect(vi.getTimerCount()).toBe(0)
})
