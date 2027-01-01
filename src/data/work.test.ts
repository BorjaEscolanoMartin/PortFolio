import { describe, expect, it } from 'vitest'
import type { Localized } from '../i18n/types'
import { projects } from './projects'
import { shortNames, workStops } from './work'

const technologiesOf = (slug: string) => projects.find((project) => project.slug === slug)?.technologies ?? []
const stop = (id: string) => workStops.find((one) => one.id === id)
const texts = (value: Localized<string>) => (typeof value === 'string' ? [value] : [value.es, value.en])

describe('work stops', () => {
  it('go in the approved order, the lab last with its four projects', () => {
    expect(workStops.map(({ id, number, projects: slugs }) => [id, number, slugs])).toEqual([
      ['tuytu-tech', '01', ['tuytu-tech']],
      ['data-insight-ai', '02', ['data-insight-ai']],
      ['chatbot-rag', '03', ['chatbot-rag']],
      ['pets', '04', ['pets']],
      ['cuadros-de-mando', '05', ['cuadros-de-mando']],
      ['laboratorio', 'LAB', ['yolo', 'email-automation', 'domotica-llm', 'iris-ml']],
    ])
  })

  it('show every project once, each with a short name', () => {
    const slugs = projects.map((project) => project.slug).sort()
    expect(workStops.flatMap((one) => one.projects).sort()).toEqual(slugs)
    expect(Object.keys(shortNames).sort()).toEqual(slugs)
  })

  it('have the short name of their project, except the lab, which has several', () => {
    const single = workStops.filter((one) => one.projects.length === 1)
    expect(single.map((one) => one.name)).toEqual(single.map((one) => shortNames[one.id]))
    expect(single).toHaveLength(5)
  })

  it('show only some of their technologies in TuyTu and in the lab, which their projects use', () => {
    expect(workStops.flatMap(({ id, shown }) => (shown ? [[id, shown]] : []))).toEqual([
      ['tuytu-tech', ['React', 'TypeScript', 'Cloudflare Workers', 'Supabase', 'PostgreSQL']],
      ['laboratorio', ['Python', 'OpenCV', 'Keras', 'Robot Framework']],
    ])
    for (const { id, projects: slugs, shown = [] } of workStops) {
      const used = slugs.flatMap(technologiesOf)
      expect(shown.filter((tech) => !used.includes(tech)), id).toEqual([])
    }
  })

  it('name a bridge that both projects use, or none when they share nothing', () => {
    expect(workStops.map((one) => one.bridge)).toEqual(['TypeScript', 'Python', 'Docker', undefined, undefined, undefined])
    workStops.slice(0, -1).forEach(({ id, projects: slugs, bridge }, i) => {
      const next = workStops[i + 1].projects.flatMap(technologiesOf)
      const shared = slugs.flatMap(technologiesOf).filter((tech) => next.includes(tech))
      if (bridge) expect(shared, id).toContain(bridge)
      else expect(shared, id).toEqual([])
    })
  })

  it('have all their texts in both languages', () => {
    expect(workStops).not.toHaveLength(0)
    for (const { id, name, line, points } of workStops) {
      const all = [name, line, ...points.flatMap((point) => (point.name ? [point.name, point.text] : [point.text]))]
      for (const text of all.flatMap(texts)) expect(text.trim(), id).not.toBe('')
      for (const { text } of points) {
        expect(text.es, id).not.toBe(text.en)
        for (const one of texts(text)) expect(one, id).toMatch(/[^.]\.$/)
      }
      expect(line.es, id).not.toBe(line.en)
    }
    for (const name of Object.values(shortNames).flatMap(texts)) expect(name.trim()).not.toBe('')
  })

  it('point to each project of the lab, and only there', () => {
    for (const { id, projects: slugs, points } of workStops) {
      expect(points.flatMap((point) => point.slug ?? []), id).toEqual(id === 'laboratorio' ? slugs : [])
    }
    expect(stop('laboratorio')?.points ?? []).toHaveLength(4)
  })

  it('have the texts changed by the user on approval', () => {
    expect(stop('tuytu-tech')?.line.es ?? '').toContain('una startup')
    expect(stop('pets')?.points[0].text).toEqual({
      es: 'Búsqueda por ubicación, servicio y fechas.',
      en: 'Search by location, service and dates.',
    })
    expect(stop('cuadros-de-mando')?.points[1].text).toEqual({
      es: 'Dos cuadros: rentabilidad en Power BI y ventas en Tableau.',
      en: 'Two dashboards: profitability in Power BI and sales in Tableau.',
    })
    expect(stop('laboratorio')?.points[1].text).toEqual({
      es: 'procesa las matrículas de alumnos que llegan por correo.',
      en: 'processes student enrolments that arrive by email.',
    })
  })
})
