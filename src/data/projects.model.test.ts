import { describe, expect, it } from 'vitest'
import { projects } from './projects'
import type { ProjectGroup } from './types'

const SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/

describe('modelo de datos de proyectos', () => {
  describe('slug', () => {
    it('cada proyecto tiene un slug único', () => {
      const slugs = projects.map((project) => project.slug)

      for (const slug of slugs) {
        expect(slug).toEqual(expect.any(String))
      }
      expect(new Set(slugs).size).toBe(projects.length)
    })

    it('cada slug cumple el formato kebab-case en minúsculas', () => {
      for (const project of projects) {
        expect(project.slug).toMatch(SLUG_PATTERN)
      }
    })

    it('los slugs, en el orden del array, son los esperados', () => {
      expect(projects.map((project) => project.slug)).toEqual([
        'tuytu-tech',
        'data-insight-ai',
        'pets',
        'cuadros-de-mando',
        'chatbot-rag',
        'yolo',
        'email-automation',
        'domotica-llm',
        'iris-ml',
      ])
    })
  })

  describe('group', () => {
    const slugsOfGroup = (group: ProjectGroup) =>
      projects.filter((project) => project.group === group).map((project) => project.slug)

    it("los proyectos con group 'main' son exactamente los cinco principales", () => {
      expect(slugsOfGroup('main')).toEqual([
        'tuytu-tech',
        'data-insight-ai',
        'pets',
        'cuadros-de-mando',
        'chatbot-rag',
      ])
    })

    it("los demás proyectos tienen group 'lab'", () => {
      expect(slugsOfGroup('lab')).toEqual([
        'yolo',
        'email-automation',
        'domotica-llm',
        'iris-ml',
      ])
    })
  })

  describe('technologies', () => {
    const technologiesOf = (slug: string) =>
      projects.find((project) => project.slug === slug)?.technologies

    it.each(['tuytu-tech', 'data-insight-ai', 'pets'])(
      "%s incluye 'PostgreSQL' en technologies",
      (slug) => {
        expect(technologiesOf(slug)).toContain('PostgreSQL')
      },
    )

    it("pets incluye 'SQL' en technologies y cuadros-de-mando no", () => {
      expect(technologiesOf('pets')).toContain('SQL')
      expect(technologiesOf('cuadros-de-mando')).not.toContain('SQL')
    })
  })
})
