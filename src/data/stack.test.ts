import { describe, expect, it } from 'vitest'
import { projects } from './projects'
import { stack } from './stack'

const techs = stack.flatMap((area) => area.techs)

describe('stack', () => {
  it('has the five areas in order, with their names in both languages', () => {
    expect(stack.map(({ id, name }) => [id, name])).toEqual([
      ['frontend', { es: 'Frontend', en: 'Frontend' }],
      ['backend', { es: 'Backend e infra', en: 'Backend & infra' }],
      ['data', { es: 'Datos', en: 'Data' }],
      ['ai', { es: 'IA', en: 'AI' }],
      ['automation', { es: 'Automatización', en: 'Automation' }],
    ])
  })

  it('has every technology of the projects once, and no other', () => {
    const used = new Set(projects.flatMap((project) => project.technologies))
    expect(techs.map((tech) => tech.name).sort()).toEqual([...used].sort())
    expect(techs).toHaveLength(49)
  })

  it('gives each technology its own id, never a project slug: both are ids of the constellation', () => {
    const ids = techs.map((tech) => tech.id)
    expect(ids).not.toHaveLength(0)
    expect(new Set(ids).size).toBe(ids.length)
    const slugs = projects.map((project) => project.slug)
    expect(ids.filter((id) => slugs.includes(id))).toEqual([])
    for (const id of ids) expect(id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/)
  })

  it('marks the main stack', () => {
    expect(techs.filter((tech) => tech.main).map((tech) => tech.name)).toEqual([
      'React',
      'TypeScript',
      'FastAPI',
      'Python',
      'SQL',
      'pandas',
      'scikit-learn',
      'Power BI',
      'LangChain',
    ])
  })

  it('keeps SQL in the data area', () => {
    const data = stack.find((area) => area.id === 'data')?.techs ?? []
    expect(data.map((tech) => tech.name)).toContain('SQL')
  })
})
