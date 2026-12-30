import { describe, it, expect } from 'vitest'
import { render } from '@testing-library/react'
import Home from './Home'

describe('Home', () => {
  it('el fondo de "Sobre mí" en adelante es un SVG vectorial que se repite en vertical', () => {
    const { container } = render(<Home />)
    const fondo = container.querySelector('#sobre-mi').parentElement

    // Un bitmap con background-size: cover se amplía hasta ×9 en móvil y se
    // pixela; el SVG en mosaico vertical se mantiene nítido a cualquier alto.
    expect(fondo.style.backgroundImage).toMatch(/fondo-ondas\.svg/)
    expect(fondo.style.backgroundRepeat).toBe('repeat-y')
  })

  it.each(['inicio', 'sobre-mi', 'competencias', 'experiencia', 'proyectos', 'contacto'])(
    'has one section with the id %s, so shared links keep working',
    (id) => {
      const { container } = render(<Home />)
      expect(container.querySelectorAll(`section[id="${id}"]`)).toHaveLength(1)
    },
  )

  it('has the work chapter right after the hero', () => {
    const { container } = render(<Home />)
    const sections = [...container.querySelectorAll('section[id]')].map((section) => section.id)
    expect(sections).toEqual(['inicio', 'proyectos', 'sobre-mi', 'competencias', 'experiencia', 'contacto'])
    expect(container.querySelector('#proyectos [data-constellation]')).not.toBeNull()
  })

  it('keeps the project cards, without the anchor, until the chapter opens the cases', () => {
    const { container } = render(<Home />)
    const card = [...container.querySelectorAll('h3')].find((title) => title.textContent === 'Chatbot RAG con LangChain')
    expect(card).toBeDefined()
    expect(card.closest('#proyectos')).toBeNull()
  })
})
