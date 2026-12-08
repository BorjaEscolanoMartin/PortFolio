import type { Localized } from '../i18n/types'

export type ProjectStatus = 'completed' | 'in-progress' | 'coming-soon'
export type ProjectCategory = 'web' | 'datos-ia'
export type ProjectGroup = 'main' | 'lab'

export interface Project {
  id: number
  // Optional for now: becomes required once every project has a slug (step 3).
  slug?: string
  // Optional for now: becomes required once every project has a group (step 4).
  group?: ProjectGroup
  title: Localized<string>
  description: Localized<string>
  technologies: string[]
  image: string
  githubUrl: string | null
  demoUrl: string | null
  reportUrl?: string
  status: ProjectStatus
  categories: ProjectCategory[]
  note?: Localized<string>
}
