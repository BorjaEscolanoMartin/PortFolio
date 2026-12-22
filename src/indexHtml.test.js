import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { ui } from './i18n/ui'
import { PAUSE_ANIMATIONS_KEY } from './motion/pauseAnimations'
import { HERO_INTRO_PENDING_ATTR } from './effects/hero-intro/mark'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const html = fs.readFileSync(path.resolve(__dirname, '../index.html'), 'utf8')

describe('index.html', () => {
  it('se sirve en español y anuncia la versión en inglés', () => {
    expect(html).toContain('<html lang="es">')
    expect(html).toContain('<meta property="og:locale" content="es_ES" />')
    expect(html).toContain('<meta property="og:locale:alternate" content="en_GB" />')
  })

  it('el título coincide con el del diccionario en español', () => {
    expect(html).toContain(`<title>${ui.es.meta.title}</title>`)
  })
})

// Commit 14: the head script of lab-efectos' hero-intro demo, the font preloads and the
// favicons.
const root = path.resolve(__dirname, '..')
const head = html.slice(html.indexOf('<head>'), html.indexOf('</head>'))
const headScript = [...head.matchAll(/<script>([\s\S]*?)<\/script>/g)]
  .map((match) => match[1])
  .find((code) => code.includes(HERO_INTRO_PENDING_ATTR))
const links = [...head.matchAll(/<link\b[^>]*>/g)].map((match) => match[0])
const attr = (tag, name) => new RegExp(`\\b${name}="([^"]*)"`).exec(tag)?.[1]
// index.html links are relative (plan, section 7): ./x is /x under the site's base path.
const fromSiteRoot = (href) => decodeURIComponent(href.replace(/^\.\//, '/'))
const publicFile = (href) => path.join(root, 'public', fromSiteRoot(href))

describe('index.html head script (hero entry mark)', () => {
  const page = document.documentElement
  let originalMatchMedia

  beforeEach(() => {
    vi.useFakeTimers()
    originalMatchMedia = window.matchMedia
    window.localStorage.clear()
    page.removeAttribute(HERO_INTRO_PENDING_ATTR)
  })
  afterEach(() => {
    vi.useRealTimers()
    window.matchMedia = originalMatchMedia
    vi.restoreAllMocks()
    window.localStorage.clear()
    page.removeAttribute(HERO_INTRO_PENDING_ATTR)
  })

  const run = () => new Function(headScript)()

  it('is an inline script in <head> that reads the pause key and sets the mark of mark.ts', () => {
    expect(headScript).toBeDefined()
    expect(headScript).toContain(`'${PAUSE_ANIMATIONS_KEY}'`)
    expect(headScript).toContain(`'${HERO_INTRO_PENDING_ATTR}'`)
  })

  it('marks the page, and removes the mark after 2.5 s if the entry has not started', () => {
    run()
    expect(page.hasAttribute(HERO_INTRO_PENDING_ATTR)).toBe(true)
    vi.advanceTimersByTime(2499)
    expect(page.hasAttribute(HERO_INTRO_PENDING_ATTR)).toBe(true)
    vi.advanceTimersByTime(1)
    expect(page.hasAttribute(HERO_INTRO_PENDING_ATTR)).toBe(false)
  })

  it('does not mark the page when "Pausar animaciones" was saved as on', () => {
    window.localStorage.setItem(PAUSE_ANIMATIONS_KEY, 'true')
    run()
    expect(page.hasAttribute(HERO_INTRO_PENDING_ATTR)).toBe(false)
  })

  it('marks the page when the saved value is anything but "true"', () => {
    window.localStorage.setItem(PAUSE_ANIMATIONS_KEY, 'false')
    run()
    expect(page.hasAttribute(HERO_INTRO_PENDING_ATTR)).toBe(true)
  })

  it('does not mark the page with reduced motion', () => {
    window.matchMedia = (media) => ({ media, matches: media === '(prefers-reduced-motion: reduce)' })
    run()
    expect(page.hasAttribute(HERO_INTRO_PENDING_ATTR)).toBe(false)
  })

  it('counts blocked storage as not paused', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    run()
    expect(page.hasAttribute(HERO_INTRO_PENDING_ATTR)).toBe(true)
  })
})

describe('index.html preloads and favicons', () => {
  it('preloads the four Ryver Sans weights shown at load, as fonts', () => {
    const fonts = links.filter((tag) => attr(tag, 'rel') === 'preload' && attr(tag, 'type') === 'font/ttf')
    expect(fonts.map((tag) => fromSiteRoot(attr(tag, 'href')))).toEqual([
      '/fonts/RyverSans Black.ttf',
      '/fonts/RyverSans Bold.ttf',
      '/fonts/Ryver Sans.ttf',
      '/fonts/RyverSans Medium.ttf',
    ])
    // The same URLs as the @font-face rules in index.css, or the browser downloads twice.
    const css = fs.readFileSync(path.join(__dirname, 'index.css'), 'utf8')
    for (const tag of fonts) {
      expect(attr(tag, 'href')).toMatch(/^\.\//)
      expect(css).toContain(`url('${fromSiteRoot(attr(tag, 'href'))}')`)
      expect(attr(tag, 'as')).toBe('font')
      expect(tag).toMatch(/\bcrossorigin\b/)
      expect(fs.existsSync(publicFile(attr(tag, 'href'))), attr(tag, 'href')).toBe(true)
    }
  })

  it('preloads the JetBrains Mono file that the hero CSS uses (the build gives it its hashed name)', () => {
    const mono = links.filter((tag) => attr(tag, 'type') === 'font/woff2')
    expect(mono).toHaveLength(1)
    const [tag] = mono
    expect(attr(tag, 'rel')).toBe('preload')
    expect(attr(tag, 'as')).toBe('font')
    expect(tag).toMatch(/\bcrossorigin\b/)
    const href = attr(tag, 'href')
    expect(href).toBe('./node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-400-normal.woff2')
    expect(fs.existsSync(path.join(root, href))).toBe(true)
    const fontsourceCss = fs.readFileSync(path.join(root, 'node_modules/@fontsource/jetbrains-mono/400.css'), 'utf8')
    expect(fontsourceCss).toContain('url(./files/jetbrains-mono-latin-400-normal.woff2)')
  })

  it('uses the lab favicons: small SVG first, .ico as 32x32, 180 px PNG for iOS', () => {
    const icons = links.filter((tag) => /\b(icon|apple-touch-icon)\b/.test(attr(tag, 'rel') ?? ''))
    expect(icons.map((tag) => [attr(tag, 'rel'), attr(tag, 'href')])).toEqual([
      ['icon', './bem-dev-favicon-small.svg'],
      ['icon', './bem-dev.ico'],
      ['apple-touch-icon', './bem-dev-180.png'],
    ])
    expect(attr(icons[0], 'type')).toBe('image/svg+xml')
    expect(attr(icons[1], 'sizes')).toBe('32x32')
    for (const tag of icons) expect(fs.existsSync(publicFile(attr(tag, 'href'))), attr(tag, 'href')).toBe(true)
  })
})

describe('index.html without JavaScript', () => {
  // DOMParser does not run scripts, so it reads the content of <noscript> as elements.
  const noscript = new DOMParser().parseFromString(html, 'text/html').querySelector('body > noscript')

  it('says who this is and that the page needs JavaScript, in Spanish', () => {
    expect(noscript).not.toBeNull()
    expect(noscript.querySelector('h1').textContent).toBe('Borja Escolano Martín')
    expect(noscript.textContent).toContain(ui.es.hero.titleParts.join(' '))
    expect(noscript.textContent).toContain('necesita JavaScript')
  })

  it('links the CV, GitHub and LinkedIn', () => {
    expect(noscript).not.toBeNull()
    const hrefs = [...noscript.querySelectorAll('a')].map((link) => link.getAttribute('href'))
    expect(hrefs).toEqual([
      `./${ui.es.hero.cvFile}`,
      'https://github.com/BorjaEscolanoMartin/',
      'https://www.linkedin.com/in/borja-escolano-martin/',
    ])
    expect(fs.existsSync(publicFile(hrefs[0]))).toBe(true)
  })
})
