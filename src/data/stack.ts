// src/data/stack.ts
// The technologies of projects.ts by area, for the constellation of the work chapter.
import type { Translated } from '../i18n/types'

export interface Tech {
  /** Id in the constellation, shared with the project slugs: never one of them. */
  id: string
  /** As in `technologies` of projects.ts. */
  name: string
  /** Part of the main stack: highlighted. */
  main?: true
}

export interface StackArea {
  id: string
  name: Translated<string>
  /** Where the whole name is too long: under the window of a project. */
  shortName?: Translated<string>
  techs: Tech[]
}

export const stack: StackArea[] = [
  {
    id: 'frontend',
    name: { es: 'Frontend', en: 'Frontend' },
    techs: [
      { id: 'react', name: 'React', main: true },
      { id: 'typescript', name: 'TypeScript', main: true },
      { id: 'vite', name: 'Vite' },
      { id: 'tailwind', name: 'Tailwind CSS' },
      { id: 'react-router', name: 'React Router' },
      { id: 'nextjs', name: 'Next.js' },
      { id: 'zod', name: 'Zod' },
      { id: 'vitest', name: 'Vitest' },
    ],
  },
  {
    id: 'backend',
    name: { es: 'Backend e infra', en: 'Backend & infra' },
    shortName: { es: 'Backend', en: 'Backend' },
    techs: [
      { id: 'fastapi', name: 'FastAPI', main: true },
      { id: 'laravel', name: 'Laravel' },
      { id: 'flask', name: 'Flask' },
      { id: 'celery', name: 'Celery' },
      { id: 'supabase', name: 'Supabase' },
      { id: 'postgresql', name: 'PostgreSQL' },
      { id: 'cloudflare-workers', name: 'Cloudflare Workers' },
      { id: 'docker', name: 'Docker' },
      { id: 'nginx', name: 'Nginx' },
      { id: 'aws', name: 'AWS' },
      { id: 'sse', name: 'SSE' },
      { id: 'smtp-imap', name: 'SMTP/IMAP' },
    ],
  },
  {
    id: 'data',
    name: { es: 'Datos', en: 'Data' },
    techs: [
      { id: 'python', name: 'Python', main: true },
      { id: 'sql', name: 'SQL', main: true },
      { id: 'pandas', name: 'pandas', main: true },
      { id: 'statsmodels', name: 'statsmodels' },
      { id: 'scikit-learn', name: 'scikit-learn', main: true },
      { id: 'power-bi', name: 'Power BI', main: true },
      { id: 'dax', name: 'DAX' },
      { id: 'power-query', name: 'Power Query' },
      { id: 'tableau', name: 'Tableau' },
      { id: 'excel', name: 'Excel' },
    ],
  },
  {
    id: 'ai',
    name: { es: 'IA', en: 'AI' },
    techs: [
      { id: 'claude-api', name: 'Claude API' },
      { id: 'langchain', name: 'LangChain', main: true },
      { id: 'chroma', name: 'Chroma' },
      { id: 'gemini-api', name: 'Gemini API' },
      { id: 'ollama', name: 'Ollama' },
      { id: 'function-calling', name: 'Function Calling' },
      { id: 'ultralytics', name: 'YOLO (Ultralytics)' },
      { id: 'opencv', name: 'OpenCV' },
      { id: 'pytorch', name: 'PyTorch' },
      { id: 'tensorflow', name: 'TensorFlow' },
      { id: 'keras', name: 'Keras' },
      { id: 'gradio', name: 'Gradio' },
      { id: 'streamlit', name: 'Streamlit' },
    ],
  },
  {
    id: 'automation',
    name: { es: 'Automatización', en: 'Automation' },
    techs: [
      { id: 'robot-framework', name: 'Robot Framework' },
      { id: 'rpa-framework', name: 'RPA Framework' },
      { id: 'selenium', name: 'Selenium' },
      { id: 'pymupdf', name: 'PyMuPDF' },
      { id: 'pyzbar', name: 'pyzbar' },
      { id: 'openhab', name: 'OpenHAB' },
    ],
  },
]
