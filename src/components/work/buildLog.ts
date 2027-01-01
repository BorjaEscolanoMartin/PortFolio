import type { EffectInstance } from '../../lib/effect'

/** What the log says (ui.<lang>.work). */
export interface BuildTexts {
  building: string
  built: string
  hoverForCode: string
}

/** The log under a window: its blocks and how much of the capture is compiled. */
export interface BuildLog extends EffectInstance {
  /** `hasTrail`: whether the capture shows its code under the cursor once compiled. */
  show(progress: number, texts: BuildTexts, hasTrail: boolean): void
}

/** What it says at the end, which is also what the page writes. */
export const builtText = ({ built }: Pick<BuildTexts, 'built'>) => `100% · ${built}`

export function buildLog(log: HTMLElement): BuildLog {
  const status = log.querySelector('[data-log-status]')
  let last: BuildTexts | null = null

  function say(text: string) {
    if (status && status.textContent !== text) status.textContent = text
  }

  return {
    show(progress, texts, hasTrail) {
      last = texts
      log.style.setProperty('--built', String(progress))
      if (progress < 1) say(`${Math.min(99, Math.round(progress * 100))}% · ${texts.building}`)
      else say(builtText(texts) + (hasTrail ? ` · ${texts.hoverForCode}` : ''))
    },
    destroy() {
      if (!last) return
      say(builtText(last))
      last = null
      log.style.removeProperty('--built')
      if (log.style.length === 0) log.removeAttribute('style')
    },
  }
}
