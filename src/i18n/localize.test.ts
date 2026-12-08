import { describe, expect, it } from 'vitest'
import { localize } from './localize'

describe('localize', () => {
  const saludo = { es: 'hola', en: 'hello' }

  it('devuelve la versión del idioma pedido', () => {
    expect(localize(saludo, 'es')).toBe('hola')
    expect(localize(saludo, 'en')).toBe('hello')
  })

  it("si el idioma pedido falta en el objeto, devuelve la versión en 'es'", () => {
    const soloEspanol: { es: string; en?: string } = { es: 'hola' }

    // @ts-expect-error -- 'en' missing on purpose: runtime fallback for untyped (JS) data
    expect(localize(soloEspanol, 'en')).toBe('hola')
  })

  it('devuelve un string tal cual', () => {
    expect(localize('TuyTu Tech', 'en')).toBe('TuyTu Tech')
  })

  it('devuelve un número tal cual', () => {
    expect(localize(42, 'en')).toBe(42)
  })

  it('devuelve null tal cual', () => {
    expect(localize(null, 'en')).toBeNull()
  })
})
