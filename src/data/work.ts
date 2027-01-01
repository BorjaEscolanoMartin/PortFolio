// src/data/work.ts
// The stops of the work chapter, in order. The projects themselves are in projects.ts: here, only what
// the chapter adds. Texts approved in docs/plans/rediseno-trabajo.md (section 5.1).
import type { Localized, Translated } from '../i18n/types'
import { projects } from './projects'
import { stack, type StackArea } from './stack'

/** A line of a stop's list; in the lab, about one of its projects, whose name opens its case. */
export interface WorkPoint {
  slug?: string
  name?: Localized<string>
  text: Translated<string>
}

export interface WorkStop {
  /** The project's slug, or 'laboratorio' for the small projects. */
  id: string
  number: string
  name: Localized<string>
  /** What it is, in a few words, for the chapter's bar. */
  kind: Translated<string>
  /** What the bar of its window says. */
  address: string
  /** Slugs, in the order they light up. */
  projects: string[]
  line: Translated<string>
  points: WorkPoint[]
  /** The technologies under its window, as in projects.ts, if they are not all of its projects'. */
  shown?: string[]
  /** The technology that leads to the next stop, if they share one. */
  bridge?: string
}

export const workStops: WorkStop[] = [
  {
    id: 'tuytu-tech',
    number: '01',
    name: 'TuyTu Tech',
    kind: { es: 'Web de una startup', en: 'Startup website' },
    address: 'tuytu.tech',
    projects: ['tuytu-tech'],
    line: {
      es: 'La web pública de una startup, de principio a fin: un único Worker sirve la página y la API.',
      en: "A startup's public website, end to end: a single Worker serves both the page and the API.",
    },
    points: [
      {
        text: {
          es: 'Formularios validados con Zod y protegidos con Turnstile.',
          en: 'Forms validated with Zod and protected with Turnstile.',
        },
      },
      { text: { es: 'Tests que vigilan la política de seguridad.', en: 'Tests that guard the security policy.' } },
    ],
    shown: ['React', 'TypeScript', 'Cloudflare Workers', 'Supabase', 'PostgreSQL'],
    bridge: 'TypeScript',
  },
  {
    id: 'data-insight-ai',
    number: '02',
    name: 'DataInsight AI',
    kind: { es: 'Datos e informes con IA', en: 'AI-powered data reports' },
    address: '~/datainsight-ai',
    projects: ['data-insight-ai'],
    line: {
      es: 'Convierte un CSV en un informe con gráficos, hallazgos comprobados y previsión.',
      en: 'Turns a CSV into a report with charts, verified findings and a forecast.',
    },
    points: [
      {
        text: {
          es: 'Las cifras que redacta la IA se comprueban contra los datos.',
          en: 'The figures the AI writes are checked against the data.',
        },
      },
      { text: { es: 'Previsión con su margen de error medido.', en: 'A forecast with its margin of error measured.' } },
    ],
    bridge: 'Python',
  },
  {
    id: 'chatbot-rag',
    number: '03',
    name: { es: 'Chatbot RAG', en: 'RAG Chatbot' },
    kind: { es: 'IA sobre documentos', en: 'AI for your documents' },
    address: '~/chatbot-rag',
    projects: ['chatbot-rag'],
    line: { es: 'Responde preguntas sobre tus PDF.', en: 'Answers questions about your PDFs.' },
    points: [
      {
        text: {
          es: 'Funciona en la nube con Gemini o en local con Ollama.',
          en: 'Runs in the cloud with Gemini or locally with Ollama.',
        },
      },
      { text: { es: 'Recuerda la conversación.', en: 'Remembers the conversation.' } },
    ],
    bridge: 'Docker',
  },
  {
    id: 'pets',
    number: '04',
    name: 'Pets',
    kind: { es: 'Aplicación full-stack', en: 'Full-stack app' },
    address: '~/plataforma-pets',
    projects: ['pets'],
    line: {
      es: 'Encuentra cuidador para tu mascota, con mapa, reservas y chat.',
      en: 'Find a sitter for your pet, with a map, bookings and chat.',
    },
    points: [
      { text: { es: 'Búsqueda por ubicación, servicio y fechas.', en: 'Search by location, service and dates.' } },
      { text: { es: 'Chat en tiempo real.', en: 'Real-time chat.' } },
    ],
  },
  {
    id: 'cuadros-de-mando',
    number: '05',
    name: { es: 'Cuadros de mando', en: 'Sales Dashboards' },
    kind: { es: 'Power BI y Tableau', en: 'Power BI & Tableau' },
    address: '~/cuadros-de-mando',
    projects: ['cuadros-de-mando'],
    line: {
      es: 'Utilidad y márgenes por país, producto y año.',
      en: 'Profit and margins by country, product and year.',
    },
    points: [
      {
        text: {
          es: 'Medidas en DAX y limpieza con Power Query.',
          en: 'DAX measures and data cleaning with Power Query.',
        },
      },
      {
        text: {
          es: 'Dos cuadros: rentabilidad en Power BI y ventas en Tableau.',
          en: 'Two dashboards: profitability in Power BI and sales in Tableau.',
        },
      },
    ],
  },
  {
    id: 'laboratorio',
    number: 'LAB',
    name: { es: 'Laboratorio', en: 'Lab' },
    kind: { es: 'Cuatro experimentos', en: 'Four experiments' },
    address: '~/laboratorio',
    projects: ['yolo', 'email-automation', 'domotica-llm', 'iris-ml'],
    line: {
      es: 'Cuatro proyectos pequeños para aprender haciendo.',
      en: 'Four small projects for learning by doing.',
    },
    points: [
      {
        slug: 'yolo',
        name: 'YOLO',
        text: { es: 'detección en imagen y vídeo.', en: 'detection in images and video.' },
      },
      {
        slug: 'email-automation',
        name: 'Email Automation',
        text: {
          es: 'procesa las matrículas de alumnos que llegan por correo.',
          en: 'processes student enrolments that arrive by email.',
        },
      },
      {
        slug: 'domotica-llm',
        name: { es: 'Domótica', en: 'Smart Home' },
        text: { es: 'órdenes en lenguaje natural.', en: 'commands in natural language.' },
      },
      {
        slug: 'iris-ml',
        name: 'Iris',
        text: { es: 'clasificación con una red neuronal.', en: 'classification with a neural network.' },
      },
    ],
    shown: ['Python', 'OpenCV', 'Keras', 'Robot Framework'],
  },
]

/** The technologies under the window of a stop, by area: the ones it chooses, or all of its projects'. */
export function stackOf({ projects: slugs, shown }: WorkStop): { area: StackArea; techs: string[] }[] {
  const used = new Set(projects.filter(({ slug }) => slugs.includes(slug)).flatMap(({ technologies }) => technologies))
  return stack
    .map((area) => {
      const names = area.techs.map(({ name }) => name)
      return { area, techs: shown ? shown.filter((name) => names.includes(name)) : names.filter((name) => used.has(name)) }
    })
    .filter(({ techs }) => techs.length > 0)
}

/** Names for the windows and the lists, where the titles of projects.ts do not fit. */
export const shortNames: Record<string, Localized<string>> = {
  'tuytu-tech': 'TuyTu Tech',
  'data-insight-ai': 'DataInsight AI',
  'chatbot-rag': { es: 'Chatbot RAG', en: 'RAG Chatbot' },
  pets: 'Pets',
  'cuadros-de-mando': { es: 'Cuadros de mando', en: 'Sales Dashboards' },
  yolo: 'YOLO',
  'email-automation': 'Email Automation',
  'domotica-llm': { es: 'Domótica', en: 'Smart Home' },
  'iris-ml': 'Iris ML',
}

/** Real size of each capture, so that it keeps its room before it loads. */
export const captureSizes: Record<string, { width: number; height: number }> = {
  'tuytu-tech': { width: 1512, height: 756 },
  'data-insight-ai': { width: 1200, height: 600 },
  'chatbot-rag': { width: 1200, height: 641 },
  pets: { width: 800, height: 616 },
  'cuadros-de-mando': { width: 1200, height: 663 },
  yolo: { width: 1200, height: 675 },
  'email-automation': { width: 1200, height: 800 },
  'domotica-llm': { width: 637, height: 569 },
  'iris-ml': { width: 1864, height: 1136 },
}
