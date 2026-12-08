import { describe, expect, it } from 'vitest'
import { projects } from './projects'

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
})
