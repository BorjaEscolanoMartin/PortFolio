// User interface texts, one dictionary per language.
// Rich text (highlighted words, word order) is stored as JSX per language.
import { Hl, Strong } from './RichText';

const languageSwitch = {
  es: 'Ver en español',
  en: 'View in English',
};

export const ui = {
  es: {
    meta: {
      title: 'Borja Escolano Martín — Desarrollador Full-Stack · Analista de datos',
    },
    languageSwitch,
    nav: {
      label: 'Principal',
      work: 'Trabajo',
      background: 'Trayectoria',
      contact: 'Contacto',
      pauseAnimations: 'Pausar animaciones',
      menu: 'Menú',
    },
    hero: {
      available: 'Disponible para incorporación inmediata',
      viewProjects: 'Ver proyectos',
      downloadCv: 'Descargar CV',
      cvFile: 'Borja_Escolano_Martin_CV.pdf',
      titleParts: ['Desarrollador Full-Stack ·', 'Datos e IA aplicada'],
      linePrefix: 'Construyo',
      words: ['interfaces', 'productos web completos', 'APIs con tests', 'análisis de datos', 'soluciones con IA'],
      lineSentence:
        'Construyo interfaces, productos web completos, APIs con tests, análisis de datos y soluciones con IA.',
      credential: 'MÁSTER FP · Inteligencia Artificial y Big Data · 2026',
      portraitAlt: 'Retrato de Borja Escolano',
    },
    work: {
      title: 'Stack y proyectos',
      // Behind the constellation, only for the eye.
      word: 'TRABAJO',
      // "3 de 8": how many technologies of an area are lit during a selection.
      countOf: 'de',
      technologies: 'Tecnologías',
      projects: 'Proyectos',
      tapAgain: 'Toca otra vez para abrir',
      skip: 'Saltar recorrido',
      goToStack: 'Ir al stack',
      // What the bar says along the journey: "Siguiente: 02 DataInsight AI · comparten TypeScript".
      next: 'Siguiente',
      share: 'comparten',
      tourEnd: 'Recorrido completo: explora el stack',
      viewCase: 'Ver caso',
      demo: 'Demo',
      code: 'Código',
      // "Ver caso de TuyTu Tech", for screen readers.
      of: 'de',
      // Under each window, along the compilation: "54% · compilando…".
      building: 'compilando…',
      built: '✓ compilado',
      hoverForCode: 'pasa el cursor para ver el código',
    },
    about: {
      title: 'SOBRE MÍ',
      paragraphs: [
        <>
          <Strong>Desarrollador Full-Stack</Strong> con experiencia práctica en aplicaciones web de principio a fin: frontend con <Hl>React</Hl> y <Hl>TypeScript</Hl>, APIs con <Hl>Node.js</Hl>, <Hl>Python (FastAPI)</Hl> y <Hl>PHP (Laravel)</Hl>, bases de datos <Hl>SQL</Hl> y despliegue con <Hl>Docker</Hl>.
        </>,
        <>
          Trabajo con <Hl>decisiones de diseño documentadas</Hl> antes del código, <Hl>test-first</Hl>, PR pequeños con <Hl>CI</Hl> y <Hl>revisión independiente</Hl> antes de cada merge. El código crítico (autenticación, permisos y datos de usuario) pasa además por una <Hl>revisión de seguridad</Hl> dedicada.
        </>,
        <>
          He completado el <Strong>Máster de FP en Inteligencia Artificial y Big Data</Strong>: análisis y visualización de datos con <Hl>SQL</Hl>, <Hl>Python</Hl> y <Hl>Power BI</Hl>, <Hl>machine learning</Hl> con scikit-learn y TensorFlow, y aplicaciones con <Hl>LLMs (RAG)</Hl> y <Hl>visión por computador</Hl>.
        </>,
      ],
      educationTitle: 'Formación Académica',
      specialisationTitle: 'Especialización',
      specialisation: [
        'Desarrollo Full-Stack (Frontend + Backend)',
        'APIs, bases de datos y despliegue',
        'Test-first, CI y revisión de código',
        'Análisis de datos y BI: SQL, Python, Power BI',
        'Machine Learning e IA aplicada: LLMs, visión por computador',
      ],
    },
    skills: {
      title: 'COMPETENCIAS',
      subtitle:
        'Stack de desarrollo web full-stack combinado con análisis de datos, Business Intelligence e inteligencia artificial aplicada.',
    },
    experience: {
      title: 'EXPERIENCIA',
    },
    projects: {
      title: 'PROYECTOS',
      subtitle:
        'Una colección de proyectos que combina desarrollo web full-stack con análisis de datos e inteligencia artificial, desde aplicaciones completas hasta modelos y dashboards de datos.',
      filters: { all: 'Todos', web: 'Web', 'datos-ia': 'Datos e IA' },
      status: { completed: 'Completado', 'in-progress': 'En desarrollo', 'coming-soon': 'Próximamente' },
      screenshotAlt: 'Captura del proyecto',
      report: 'Informe (PDF)',
      ctaQuestion: '¿Tienes un proyecto en mente? ¡Hablemos!',
      ctaButton: 'Contactar',
    },
    contact: {
      title: 'CONTACTO',
      subtitle:
        '¿Tienes un proyecto en mente? Me encantaría colaborar contigo. Ponte en contacto y construyamos algo increíble juntos.',
      infoTitle: 'Información de Contacto',
      infoText:
        'Estoy disponible para proyectos freelance, colaboraciones y oportunidades laborales. No dudes en contactarme a través de cualquiera de estos medios.',
      emailLabel: 'Email',
      phoneLabel: 'Teléfono',
      locationLabel: 'Ubicación',
      location: '03660 Novelda, Alicante, España',
      followMe: 'Sígueme en',
      directTitle: 'Escríbeme directamente',
      directText:
        'Elige la vía que prefieras. Todos los botones abren un mensaje ya preparado para que solo tengas que escribir lo que necesitas y enviar.',
      sendEmail: 'Enviar email',
      openGmail: 'Abrir en Gmail',
      copy: 'Copiar dirección',
      copied: '¡Email copiado!',
      whatsapp: 'Escribir por WhatsApp',
      orWriteTo: 'O escríbeme a',
      message: {
        subject: 'Contacto desde tu Portfolio',
        body: `Hola Borja,

Me pongo en contacto contigo desde tu portfolio porque...

Un saludo.`,
        whatsapp: 'Hola Borja, te escribo desde tu portfolio...',
      },
    },
    footer: {
      tagline: 'Desarrollador Full-Stack · Datos e IA',
    },
  },
  en: {
    meta: {
      title: 'Borja Escolano Martín — Full-Stack Developer · Data Analyst',
    },
    languageSwitch,
    nav: {
      label: 'Main',
      work: 'Work',
      background: 'Background',
      contact: 'Contact',
      pauseAnimations: 'Pause animations',
      menu: 'Menu',
    },
    hero: {
      available: 'Available to start immediately',
      viewProjects: 'View projects',
      downloadCv: 'Download CV',
      cvFile: 'Borja_Escolano_Martin_CV_EN.pdf',
      titleParts: ['Full-Stack Developer ·', 'Data & Applied AI'],
      linePrefix: 'I build',
      words: ['interfaces', 'end-to-end web products', 'tested APIs', 'data analytics', 'AI solutions'],
      lineSentence: 'I build interfaces, end-to-end web products, tested APIs, data analytics and AI solutions.',
      credential: "VOCATIONAL MASTER'S · AI & Big Data · 2026",
      portraitAlt: 'Portrait of Borja Escolano',
    },
    work: {
      title: 'Stack and projects',
      word: 'WORK',
      countOf: 'of',
      technologies: 'Technologies',
      projects: 'Projects',
      tapAgain: 'Tap again to open',
      skip: 'Skip the tour',
      goToStack: 'Go to the stack',
      next: 'Next',
      share: 'both use',
      tourEnd: 'Tour complete: explore the stack',
      viewCase: 'View case',
      demo: 'Demo',
      code: 'Code',
      of: 'for',
      building: 'compiling…',
      built: '✓ compiled',
      hoverForCode: 'hover to see the code',
    },
    about: {
      title: 'ABOUT ME',
      paragraphs: [
        <>
          <Strong>Full-Stack Developer</Strong> with hands-on experience building end-to-end web applications: frontend with <Hl>React</Hl> and <Hl>TypeScript</Hl>, APIs with <Hl>Node.js</Hl>, <Hl>Python (FastAPI)</Hl> and <Hl>PHP (Laravel)</Hl>, <Hl>SQL</Hl> databases and deployment with <Hl>Docker</Hl>.
        </>,
        <>
          I work with <Hl>documented design decisions</Hl> before writing code, <Hl>test-first</Hl>, small PRs with <Hl>CI</Hl> and <Hl>independent review</Hl> before every merge. Critical code (authentication, permissions and user data) also goes through a dedicated <Hl>security review</Hl>.
        </>,
        <>
          I have completed the <Strong>Vocational Master&apos;s in Artificial Intelligence and Big Data</Strong>: data analysis and visualisation with <Hl>SQL</Hl>, <Hl>Python</Hl> and <Hl>Power BI</Hl>, <Hl>machine learning</Hl> with scikit-learn and TensorFlow, and applications with <Hl>LLMs (RAG)</Hl> and <Hl>computer vision</Hl>.
        </>,
      ],
      educationTitle: 'Education',
      specialisationTitle: 'Specialisation',
      specialisation: [
        'Full-Stack Development (Frontend + Backend)',
        'APIs, databases and deployment',
        'Test-first, CI and code review',
        'Data analysis and BI: SQL, Python, Power BI',
        'Machine Learning and applied AI: LLMs, computer vision',
      ],
    },
    skills: {
      title: 'SKILLS',
      subtitle:
        'A full-stack web development stack combined with data analysis, Business Intelligence and applied artificial intelligence.',
    },
    experience: {
      title: 'EXPERIENCE',
    },
    projects: {
      title: 'PROJECTS',
      subtitle:
        'A collection of projects combining full-stack web development with data analysis and artificial intelligence, from complete applications to models and data dashboards.',
      filters: { all: 'All', web: 'Web', 'datos-ia': 'Data & AI' },
      status: { completed: 'Completed', 'in-progress': 'In progress', 'coming-soon': 'Coming soon' },
      screenshotAlt: 'Screenshot of',
      report: 'Report (PDF)',
      ctaQuestion: "Have a project in mind? Let's talk!",
      ctaButton: 'Get in touch',
    },
    contact: {
      title: 'CONTACT',
      subtitle:
        "Have a project in mind? I'd love to work with you. Get in touch and let's build something great together.",
      infoTitle: 'Contact Information',
      infoText:
        "I'm available for freelance projects, collaborations and job opportunities. Feel free to reach out through any of these channels.",
      emailLabel: 'Email',
      phoneLabel: 'Phone',
      locationLabel: 'Location',
      location: '03660 Novelda, Alicante, Spain',
      followMe: 'Follow me on',
      directTitle: 'Write to me directly',
      directText:
        'Pick whichever option you prefer. Every button opens a ready-made message, so you only need to write what you need and send it.',
      sendEmail: 'Send email',
      openGmail: 'Open in Gmail',
      copy: 'Copy address',
      copied: 'Email copied!',
      whatsapp: 'Message on WhatsApp',
      orWriteTo: 'Or write to me at',
      message: {
        subject: 'Contact from your portfolio',
        body: `Hi Borja,

I'm getting in touch through your portfolio because...

Best regards.`,
        whatsapp: "Hi Borja, I'm writing to you from your portfolio...",
      },
    },
    footer: {
      tagline: 'Full-Stack Developer · Data & AI',
    },
  },
};
