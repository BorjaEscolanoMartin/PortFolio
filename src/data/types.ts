import type { Localized, Translated } from '../i18n/types'

export type ProjectStatus = 'completed' | 'in-progress' | 'coming-soon'
export type ProjectCategory = 'web' | 'datos-ia'
export type ProjectGroup = 'main' | 'lab'

export interface Project {
  id: number
  slug: string
  group: ProjectGroup
  title: Localized<string>
  description: Translated<string>
  technologies: string[]
  image: string
  githubUrl: string | null
  demoUrl: string | null
  reportUrl?: string
  status: ProjectStatus
  categories: ProjectCategory[]
  note?: Localized<string>
}
