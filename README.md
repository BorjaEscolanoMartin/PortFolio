# Portfolio — Borja Escolano Martín

Sitio web personal desarrollado con React 19 y Vite, desplegado en GitHub Pages.

**Demo en vivo:** [borjaescolanomartin.github.io/PortFolio](https://borjaescolanomartin.github.io/PortFolio/)

---

## Stack

| Capa | Tecnologías |
|------|-------------|
| Frontend | React 19, JavaScript y TypeScript, Vite 8 |
| Estilos | Tailwind CSS 4 |
| Animación | GSAP, OGL (WebGL) |
| Iconos | React Icons |
| Testing | Vitest, Testing Library, Playwright |
| CI | GitHub Actions |
| Despliegue | GitHub Pages (gh-pages) |

---

## Características

- Diseño responsive con tema oscuro y acento lime-green
- Secciones: Hero, Trabajo, Sobre mí, Competencias, Experiencia, Contacto
- Capítulo Trabajo: una constelación une las 49 tecnologías con los 9 proyectos y, en escritorio, el scroll los recorre uno a uno
- Cada proyecto tiene una dirección que se puede compartir (`#/proyectos/<slug>`): lleva a su parada y, en los del laboratorio, abre su ficha
- Sección Competencias con 5 grupos (Frontend · Backend y bases de datos · Datos y BI · IA y Machine Learning · DevOps y herramientas)
- Hero animado: entrada por pasos, nombre revelado por bloques, palabra que rota y estela de código en WebGL sobre la foto
- Botón «Pausar animaciones» en la cabecera, que se recuerda entre visitas; con movimiento reducido no hay animaciones
- Descarga directa del CV en PDF
- Navegación por anclas sin router
- Metadatos SEO y Open Graph (imagen de compartición propia, JSON-LD `Person`)

---

## Instalación y uso local

```bash
# Instalar dependencias
npm install

# Iniciar servidor de desarrollo
npm run dev

# Ejecutar los tests
npm test

# Comprobar tipos
npm run typecheck

# Prueba de humo e2e (Playwright, contra el build)
npx playwright install chromium   # la primera vez
npm run test:e2e

# Lint
npm run lint

# Build de producción
npm run build

# Preview del build
npm run preview

# Desplegar en GitHub Pages
npm run deploy
```

Cada push y pull request ejecuta lint, comprobación de tipos, tests, build y la prueba de humo e2e (Playwright) en GitHub Actions
(`.github/workflows/ci.yml`).

---

## Estructura del proyecto

```
src/
├── components/
│   ├── Header.jsx
│   ├── Hero.jsx        # Presentación animada (efectos en heroEffects.ts y effects/)
│   ├── About.jsx       # Sobre mí, formación e idiomas
│   ├── Skills.jsx       # Competencias (grupos de tecnologías)
│   ├── Experience.jsx  # Experiencia laboral
│   ├── work/           # Capítulo Trabajo: constelación, recorrido y vista de caso
│   ├── Contact.jsx     # Formulario de contacto
│   └── Footer.jsx
├── data/
│   ├── projects.ts     # Datos de los proyectos
│   ├── stack.ts        # Tecnologías de la constelación, por área
│   ├── work.ts         # Orden, textos y capturas del recorrido
│   ├── skills.js       # Grupos de competencias
│   └── education.js    # Formación e idiomas
├── effects/             # Efectos del hero y de Trabajo, copiados de lab-efectos (ver LAB_ORIGIN.md)
├── lib/                 # Utilidades de esos efectos
├── motion/              # «Pausar animaciones»: contexto y preferencia guardada
├── pages/
│   └── Home.jsx         # Composición de secciones
└── App.jsx
e2e/                     # Pruebas con Playwright
public/                  # Assets estáticos (WebP, CV, fuentes, favicons, og-image)
```

---

## Contacto

- **Email:** escolanomartinborja@gmail.com
- **LinkedIn:** [borja-escolano-martin](https://www.linkedin.com/in/borja-escolano-martin/)
- **GitHub:** [BorjaEscolanoMartin](https://github.com/BorjaEscolanoMartin/)
