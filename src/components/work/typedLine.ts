import type { EffectInstance } from '../../lib/effect'

const CHARACTERS = 2
const EVERY_MS = 26

/** The line of a panel, typed with a cursor. The room of the whole text is there from the start. */
export interface TypedLine extends EffectInstance {
  /** Types it from the start; again, if it was typed. */
  play(): void
  /** Leaves it whole at once, as the page wrote it. */
  finish(): void
}

/** `line` has its text in an element of its own, which the page changes for another in each language. */
export function typedLine(line: HTMLElement): TypedLine {
  let timer: ReturnType<typeof setInterval> | undefined
  /** What is being typed, and its whole text. */
  let current: { el: Element; text: string } | null = null

  function finish() {
    clearInterval(timer)
    if (current) current.el.textContent = current.text
    current = null
  }

  return {
    play() {
      finish()
      const el = line.firstElementChild
      if (!el) return
      const text = el.textContent ?? ''
      current = { el, text }
      const typed = document.createTextNode('')
      const cursor = document.createElement('i')
      cursor.setAttribute('data-cursor', '')
      cursor.setAttribute('aria-hidden', 'true')
      const rest = document.createElement('span')
      rest.setAttribute('data-untyped', '')
      rest.textContent = text
      el.replaceChildren(typed, cursor, rest)
      let count = 0
      timer = setInterval(() => {
        count += CHARACTERS
        typed.data = text.slice(0, count)
        rest.textContent = text.slice(count)
        if (count < text.length) return
        clearInterval(timer)
        rest.remove()
      }, EVERY_MS)
    },
    finish,
    destroy: finish,
  }
}
