import { describe, it, expect } from 'vitest'
import { render } from '@testing-library/react'
import Home from './Home'
import { projects } from '../data/projects'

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

  it('has every project in the work chapter, and nowhere else', () => {
    const { container } = render(<Home />)
    const images = projects.map(({ image }) => [...container.querySelectorAll(`img[src="${image}"]`)])
    images.forEach((ofProject, i) => {
      expect(ofProject.length, projects[i].slug).toBeGreaterThan(0)
      ofProject.forEach((image) => expect(image.closest('#proyectos'), projects[i].slug).not.toBeNull())
    })
    expect(container.querySelectorAll('a[href^="#/proyectos/"]').length).toBeGreaterThanOrEqual(projects.length)
  })
})
