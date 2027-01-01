# Plan: integrar el capítulo Trabajo del lab (1c3fbdb) en el Portfolio

Rama: `feat/rediseno-trabajo` (desde `af2aa2b`). Origen: `~/proyectos/lab-efectos`, `main` en `1c3fbdb`, solo lectura: `demos/scroll-tour/`, `specs/S-scroll-tour.md` y `NOTES.md`.
Estado: **aprobado por el usuario el 2026-12-30**, con D1 a D10 según la recomendación y los textos del punto 5. Es el registro que lee el revisor: aquí se anotan las decisiones y el avance.

## 1. Decidido por el usuario (2026-12-30)

- U1. El capítulo va justo después del hero, a ancho completo, sustituye a la sección Proyectos y conserva el ancla `#proyectos`.
- U2. Competencias se queda como está hasta diseñar Trayectoria (20 de sus 45 elementos no están en la constelación; comprobado).
- U3. Orden: TuyTu, DataInsight AI, Chatbot RAG, Pets, Cuadros de mando y Laboratorio.
- U4. Vista de caso con URL `#/proyectos/<slug>`, con un hook propio sobre `hashchange` y sin router. Solo reacciona a lo que empieza por `#/proyectos/`. El botón atrás la cierra y un enlace directo la abre.
- U5. Contenido del caso: el de `projects.ts` (descripción, tecnologías, estado, nota y enlaces), sin textos inventados.
- U6. Botones del panel: «Ver caso», «Demo» y «Código», según lo que tenga cada proyecto.
- U7. `stack.ts`: área y marca de stack principal de cada tecnología, con ids que no coincidan con ningún slug y un test que lo compruebe. Las tecnologías de cada proyecto salen de `projects.ts`.
- U8. «Pausar animaciones» usa `PauseAnimationsProvider`, como la cabecera.
- U9. Todo en español y en inglés. El código que compila se queda en español.
- U11. SQL sale de Cuadros de mando, porque en su repositorio no hay SQL, y pasa a Pets, donde sí se usa (`GeolocationService.php:41`, `selectRaw`). Va en su propio commit. Comprobado: siguen saliendo 49 tecnologías y los puentes no cambian.
- U12 (2026-12-30, en la parada 1). **Aspecto de la constelación**, según el diseño aprobado, en `work.css`, sin tocar los efectos copiados, en commits propios y antes de montar el recorrido. Sustituye a lo dicho antes sobre la letra. En escritorio, siendo `--free` el alto libre sobre la barra del capítulo (52 px):
  - TRABAJO_ / WORK_: Ryver Sans Black, interlineado 0.8, espaciado -0.045em, a todo el ancho, abajo a la izquierda, detrás de los proyectos y cortada por el borde inferior (baja un 11 % de su alto). Opacidad 0.035. El tamaño sale del número de letras.
  - Filas del stack: `clamp(24px, free × 0.033, 34px)`. Hueco entre stack y proyectos: `clamp(14px, free × 0.05, 52px)`.
  - Nombres: JetBrains Mono, `clamp(12px, free × 0.0165, 16px)`, `#b4b8a9`. Stack principal en reposo: blanco, negrita y un 8 % mayor.
  - Títulos de las áreas: JetBrains Mono normal, lima, espaciado 0.06em. En una selección, los de las áreas sin nada encendido pasan a gris.
  - Puntos: 9 px en `#cfd1c7`; en lima, 12 px (principal o 2 proyectos), 14 (3), 16 (4) y 20 (6). Crecen desde su centro, sin mover nombres ni líneas. Anillo del stack principal, fino y separado.
  - Ventanas: hueco `clamp(18px, 3.6vw, 84px)`, sin caja: borde y sombra solo en la miniatura; en su barra, solo los puntos.
  - Etiqueta debajo, fuera de la miniatura: nombre en Ryver Sans Bold y número en JetBrains Mono negrita, oscuro sobre lima. LAB, en lima con borde y sin relleno. El ✓ ocupa el sitio del número.
  - En móvil: los mismos colores, letra y puntos; la maqueta no cambia.
  - Lo que el encargo no fija sale del recorrido del lab, ya aprobado (`chapter.css`): ancho máximo de `free × 1.85` y miniaturas de proporción 1.495. Se enseña al usuario en la parada.
  - Tiene que caber a 1024 × 600, 1366 × 650, 1920 × 1000 y 2560 × 1271, en los dos idiomas y durante una selección, con las líneas en el centro de los puntos. Los estados de selección no cambian.
- U13 (2026-12-30). Parada 1 aprobada. El arreglo del ancla de la URL al abrir la web va en este bloque, en su propio commit y con su e2e. El límite de 15 s, solo en `effects`.
- U14 (2026-12-30). Aspecto aprobado, con las decisiones de L13 y L14, y dos cambios, cada uno en su commit y antes de seguir:
  - Palabra de fondo sin «_»: TRABAJO y WORK, centradas a lo ancho de la pantalla, con el mismo margen a los dos lados y sin cortarse por ellos. TRABAJO conserva el tamaño de letra que tenía con el «_» (cerca del 90 % del ancho) y WORK usa el mismo, así que ocupa cerca del 60 %: más grande, subiría por detrás del stack. El margen se mide en la tinta de las letras, no en su caja, con 2 px de tolerancia. El corte por abajo se queda igual.
  - El título «Stack y proyectos» deja de verse, en escritorio y en móvil, sin nada en su lugar ni hueco. El `h2` sigue en el HTML para lectores de pantalla, y la frase queda solo en la barra del capítulo.
- U15 (2026-12-30). No se guarda trabajo en `git stash`: si hay que apartar algo, se pregunta. El que hay se recupera con `apply` y no se borra.
- U16 (2026-12-31, lectura de U14, pendiente de que la vea el usuario). En `flow`, la barra del capítulo no se ve arriba, donde estaba el título: aparece por encima, sin mover nada, solo cuando el teclado llega a ella. En el recorrido se ve siempre, abajo.
- U17 (2026-12-31). **La parada 2 no está aprobada**: el proyecto abierto no es el diseño elegido. El aprobado está en `referencia-trabajo/` (`DISENO.md`, que manda, `capturas/` y `prototipo/`), que no se sube nunca. El aspecto se rehace en tres bloques, con parada al final de cada uno: 2a, proyecto abierto con la estela de código; 2b, barra del capítulo arriba, sin la de abajo ni la lateral; 2c, stack principal en la constelación. En cada parada, capturas a 1440 × 800, 1024 × 600 y 2560 × 1271 junto a las de referencia y la lista de todas las diferencias. Los efectos copiados no se tocan. Si un test existente choca, se enseña su diff antes de cambiarlo.
- U18 (2026-12-31). **Mandan las capturas, también en la constelación. Sustituye a U12 y U14 donde choquen**: miniaturas de esquinas rectas, con la captura en proporción 1.89 (no 1.495 el conjunto); el ✓ va tras el nombre y el número se queda; las líneas acaban en verde. Excepción: el segundo punto de la barra de las miniaturas sale cortado en las capturas por un fallo del prototipo; aquí se ven los dos enteros.
- U19 (2026-12-31). Bajo la ventana, TuyTu enseña React, TypeScript, Cloudflare Workers, Supabase y PostgreSQL, y el Laboratorio, Python, OpenCV, Keras y Robot Framework. Los demás, todas las suyas, sacadas de los datos. La estrella de la barra (2b) cuenta siempre todas las tecnologías del proyecto, también en TuyTu.
- U20 (2026-12-31). Los nombres del Laboratorio que abren su caso llevan un subrayado lima fino y foco visible, aunque la captura no lo tenga.
- U21 (2026-12-31). «Trayectoria ↓» va a `#experiencia`, provisional (ver Pendientes). Sustituye a D9.
- U22 (2026-12-31). Aprobado también: los colores del diseño (`#0a0a0b` y `#f2f2ec`) solo dentro del capítulo; el título se destapa solo la primera vez; con «Pausar animaciones», la línea sale entera y no hay estela ni «pasa el cursor…», frase que tampoco sale en pantallas táctiles; las viñetas acaban en punto; hasta el 2b siguen las barras antiguas; en móvil se monta la propuesta de la sección 5 de `DISENO.md`, con las capturas enteras, y se enseña sin darla por buena; en el 2b, una sola función coloca el punto de la barra, sin conectarla a `onTravel`, que en el lab aún no existe.
- U10. La fluidez es un límite conocido: no se trabaja en ella, pero no se empeora.
- U23 (2027-01-01). **«Ver caso» se queda solo en el Laboratorio.** Cambia U4 y U6, y lo que 4.5 y 5 dicen de «Ver caso»:
  - Constelación: pulsar una ventana lleva a su parada (en `flow`, a su tarjeta), y las cuatro del Laboratorio, al Laboratorio. Ninguna abre una ficha ni cambia la URL. Con Ctrl abren su dirección; la del Laboratorio es `#/proyectos/laboratorio`. En móvil, el aviso es «Toca otra vez para verlo» («Tap again to see it»).
  - Proyectos principales: el primer botón que haya (Demo; si no, Código) es el principal, en lima. Su nota va en pequeño junto a los botones, y el informe de Cuadros de mando es un botón más.
  - `#/proyectos/<slug>`: las de los principales llevan a su parada; las del Laboratorio abren su ficha.
  - Laboratorio: cada captura lleva siempre a la vista su nombre, el mismo que su viñeta («Iris», no «Iris ML»), y abre su ficha; con cursor o foco, marco lima. Los nombres subrayados siguen igual.
  - Se quitan el código, los textos y los tests que solo servían para la ficha de los principales.
- U24 (2027-01-01). Aprobado borrar `Projects.jsx`, su test y los textos que solo usaban ellos, en su propio commit. `categories` se conserva.

Se trabaja como con el hero: copias byte a byte de los efectos (`LAB_ORIGIN.md`), demo adaptada, revisor en cada rojo y antes de cada commit, parada al final de cada bloque, sin push. Ningún borrado sin preguntar.

## 2. Comprobado

En una copia fuera del repositorio, sin instalar nada (jsdom 31 se tomó del `node_modules` del lab):

| Comprobación | Resultado |
|---|---|
| Efectos con el `tsconfig` estricto | Compilan. Con ES2022 hay 3 errores, todos en `flip-window.test.ts` (323, 1068 y 1369: `toReversed`, `toSorted`). Con ES2023, 0 |
| ESLint | 2 errores: `_family` en `compile.test.ts` (976 y 1424). Nada más |
| Tests con jsdom 29.1.1 | 585 de 587. Fallan los 2 de `flip-window` sobre el radio de las esquinas |
| Tests con jsdom 31.0.1 | 587 de 587: 448 de `effects` y 139 de `app` |
| `src/lib` | Cambian `effect.ts`, `image-shown.ts` y `on-viewport-change.ts`, y los tests de los dos últimos. Son ampliaciones: lo que usa el hero no cambia. Los 4 efectos del hero son idénticos en `1c3fbdb` |
| Capturas | Las 9 de `public/` son idénticas a las del lab |
| Datos | Las tecnologías de los 9 proyectos coinciden con las de la demo (antes de U11): 49 en total. El único id que choca con un slug es `yolo` |

- **Instalación, hecha por el usuario:** `npm install -D --save-exact jsdom@31.0.1`. Pide Node 22.22.2 o superior, o 24.15 o superior; aquí hay 24.21.0 y el CI usa `22`, que resuelve a la última 22.
- No hacen falta más dependencias: `gsap` 3.15.1 (con ScrollTrigger y ScrollToPlugin), `ogl` y `@fontsource/jetbrains-mono` ya están. La palabra de fondo usa el peso 700 de JetBrains Mono: 22 KB más en latín.
- Esta copia de `image-shown` cierra el pendiente P1 del plan del hero. P2 (test de `block-reveal`) sigue abierto: ese test no ha cambiado en el lab.

## 3. Qué se copia y qué se adapta

**Copia exacta** (md5 en `LAB_ORIGIN.md`, que pasa a `1c3fbdb`):
- `src/effects/{constellation,compile,flip-window,scroll-tour}` con sus tests.
- `src/lib`: los cinco ficheros que cambian y los nuevos `layout-rect`, `layout-size`, `on-enter-visible`, `on-fonts-loaded`, `on-media-change` y `on-size-change`, con los tests que tengan.
- `demos/compile/texts.ts` → `src/data/projectCode.ts` (el código que compila, en español).

**Adaptado** (las diferencias se anotan en `LAB_ORIGIN.md`), en `src/components/work/`:

| Lab | Portfolio | Qué cambia |
|---|---|---|
| `index.html` | `WorkChapter.jsx`, `Constellation.jsx`, `ProjectStop.jsx`, `ChapterBar.jsx`, `CaseDialog.jsx` | Se pinta desde los datos y en dos idiomas |
| `main.ts` | `workEffects.ts` | Sin parámetros de URL; con pausa, idioma y `destroy()` |
| `stop-window.ts` con `stop-window.test.ts`, y `card-captures.ts` | mismo nombre en `camelCase` | Rutas; el código se busca por la captura del proyecto. La ventana y su captura se crean por separado (D1) |
| `chapter-cases.ts`, `case-view.ts`, `scroll-lock.ts` | `caseView.ts`, `scrollLock.ts` | Cerrar pasa por el historial (punto 4.5) |
| `constellation.css`, `chapter.css` y lo necesario de `compile.css` | `work.css` | Colores y fuentes del `@theme`, todo bajo `.work` y `.case-dialog`, selectores por slug |

Tres detalles que la copia directa rompería:
- El CSS del lab escribe un texto: «· Toca otra vez para abrir» (`content`). Pasa a `attr(data-tap-hint)` para poder traducirlo.
- El reset de Tailwind quita las viñetas de las listas y el tamaño y la negrita de `h2` y `h3`, y cambia `box-sizing`. Se repone en `work.css` y se compara a ojo con el lab.
- La palabra de fondo es `TRABAJO`, o `WORK` en inglés, con el mismo tamaño de letra (U14).

**Datos nuevos:**
- `src/data/stack.ts`: las 49 tecnologías con `id`, `name` (igual que en `projects.ts`), `area` y `main`. Áreas: Frontend 8, Backend e infra 12, Datos 10, IA 13 y Automatización 6. Stack principal, como en la demo: React, TypeScript, FastAPI, Python, SQL, pandas, scikit-learn, Power BI y LangChain. El id de YOLO es `ultralytics`.
- `src/data/work.ts`: orden de las paradas, título corto, dirección, línea, viñetas, tecnologías destacadas, puente y tamaño de cada captura, por slug. En `projects.ts` solo cambia SQL (U11); su orden lo fija un test.
- Tests de datos: ningún id coincide con un slug; toda tecnología de `projects.ts` está en `stack.ts` y al revés; las destacadas y el puente existen en sus proyectos; los nueve proyectos salen una vez; cada captura mide lo que se declara; todos los textos están en los dos idiomas.

## 4. Cómo encaja en React

**Regla general:** React pinta el HTML, y lo que escriben los efectos no puede depender del estado de React. En concreto:
- **Atributos que React no pinta nunca:** `data-state`, `data-mode`, `data-phase`, `data-panel`, `data-selection`, `data-flip-out`, `data-passed`, `inert`, `aria-current` y `style` en los elementos que mueven los efectos, y `aria-pressed` en las tecnologías.
- **Nodos que añaden los efectos:** el `<svg>` de líneas, el de la estela de la ventana, los `<canvas>` y las capas de los títulos. React no cambia los hijos de esos contenedores, salvo el título (4.4).
- **El contador de cada área** (`data-galaxy-count`): la constelación sustituye su texto. El número va solo en su `<span>`, es constante e igual en los dos idiomas, así que React no lo vuelve a pintar.
- **`<p data-where>`** se pinta vacío: su texto lo escribe `workEffects.ts`.

### 4.1 Montar y destruir
- Mismo patrón que `useHeroEffects`: un `useEffect` pide el módulo, arranca los efectos y devuelve `destroy()`. Orden de creación: vista de caso, constelación y recorrido. La vista de caso va primero porque las dos escuchan Escape.
- Si al arrancar el foco ya está en un panel, se lleva la página a su parada: el efecto solo se entera con `focusin`.
- `destroy()` en orden inverso: recorrido, ventanas y capturas, títulos, constelación y vista de caso.

### 4.2 StrictMode
- El primer montaje se cancela antes de que llegue el módulo, como en el hero. Un test con `<StrictMode>` comprueba que queda una sola instancia viva, y otro, con los efectos reales, que no hay errores en consola ni capas de líneas duplicadas.

### 4.3 Carga aparte, sin saltos
- `workEffects.ts` llega con `import()`. Vite separará lo que comparte con el hero (GSAP y OGL).
- **El problema:** la sección pasa de su alto natural a 11 pantallas cuando arranca el recorrido. Si eso ocurre tarde, `#contacto`, una recarga a media página o quien ya ha bajado sufren un salto.
- **La solución:** un `useLayoutEffect` reserva el sitio antes del primer pintado. Si la pantalla es de 1024 × 600 o más y no hay movimiento reducido, escribe `data-mode="tour"` y `--tour-screens`, calculado con `screensOf` de `tour-position.ts`, que no depende de GSAP. El efecto escribe después los mismos valores. Mientras no haya `data-phase`, el CSS oculta las ventanas grandes y la barra lateral.
- Hasta que arranque el efecto, la reserva sigue la misma media query: si la ventana baja de 1024 × 600, se quita.
- **Si el módulo llega con la página en movimiento, espera a que pare.** Crear el recorrido llama a `ScrollTrigger.refresh()`, que lleva la página arriba y la devuelve, y eso corta un desplazamiento suave en curso. El revisor lo reprodujo en Chromium: un salto a `#proyectos` se quedó en y = 2.
- Si el módulo no carga, se quita la reserva y queda el modo `flow`: todos los proyectos a la vista, uno tras otro.
- En `flow` no hay reserva: las imágenes llevan `width` y `height`.
- **e2e:** el alto de la página es el mismo antes y después de arrancar, `#contacto` acaba en su sitio y una recarga a mitad del recorrido vuelve a la misma parada, con el módulo servido tarde. Además, pulsar «Trabajo» justo antes de que llegue el módulo acaba en la sección.

### 4.4 Cambio de idioma a mitad del recorrido
- El recorrido **no** se destruye: se perdería el alto de la sección y la página saltaría. Solo se rehace lo que depende del texto, en un `useLayoutEffect([lang])`:
  - La barra del capítulo se vuelve a escribir en el idioma nuevo.
  - Los títulos aún tapados se vuelven a medir. El texto del `<h3>` va en un `<span key={lang}>` para que React no borre las capas del efecto.
  - La constelación se destruye y se crea de nuevo, con la misma selección y la misma pausa, porque solo redibuja sus líneas si cambia el tamaño de la raíz. Si la entrada ya se vio, no se repite (`deps.isInViewport`). Una tecnología fijada con un clic se suelta.
- Hoy el selector ES/EN está en la cabecera, que se va con el scroll: a mitad del recorrido solo se llega a él con el teclado (ver D8).
- En `flow`, los textos cambian el alto de las tarjetas. Chrome y Firefox mantienen en su sitio lo que se está viendo; en Safari la página puede moverse, y se acepta.
- **e2e:** cambiar de idioma en el reposo de la parada 3 deja la misma posición (2 px), la misma ventana y los textos nuevos.

### 4.5 Vista de caso e historial
- `useCaseRoute()` devuelve el slug abierto o `null`. Un slug que no existe no abre nada.
- Los enlaces son `<a href="#/proyectos/slug">` normales: con Ctrl se abren en otra pestaña. No hay ningún elemento con ese id, así que la página no se mueve. Como en el lab, los de un panel que aún no está en `ready` no hacen nada.
- **La URL manda.** «Volver», Escape y el botón atrás hacen lo mismo: cambia la URL y, como consecuencia, se cierra la ventana con su animación.
  - Abierto desde la página: al abrir se marca la entrada del historial, y cerrar es `history.back()`.
  - Abierto con un enlace directo: no hay a dónde volver, así que cerrar usa `history.replaceState` (D2). No dispara `hashchange`: el hook actualiza su estado él mismo. `location.replace('#proyectos')` sí avisaría, pero llevaría la página al principio de la sección.
  - Si el navegador cierra el diálogo por su cuenta (un segundo `cancel` en Chrome, o Escape sin el módulo), el evento `close` limpia la URL por el mismo camino.
  - Dos Escape seguidos no pueden retroceder dos veces, o se saldría de la web. Lleva su test.
- **La página no se mueve al cerrar.** Al volver, el navegador restaura el scroll guardado, que ya no vale si la ventana cambió de tamaño con el caso abierto. Antes de abrir se pone `history.scrollRestoration = 'manual'` en la entrada de la página, y al volver se deja como estaba. Probado en Chromium con una página mínima: con `auto` vuelve a 3000 y con `manual` se queda en 3600, y al recargar después conserva el sitio. Lleva su e2e, con cambio de tamaño. La entrada del caso hereda `manual`: justo después de abrir se pone en `auto`, o una recarga con el caso abierto empezaría arriba.
- Límite: tras el botón adelante no hay clic en el que poner `manual`. Si además cambia el tamaño de la ventana, al volver la página puede moverse. Se acepta.
- El contenido se mantiene hasta que termina la animación de cierre. El foco vuelve al enlace que lo abrió. Con enlace directo o con el botón adelante no lo hay: va al «Ver caso» de ese proyecto (en el laboratorio, a su nombre).
- Límite: cada entrada del historial guarda su `?lang=`. Si se cambia de idioma, se pulsa adelante y se recarga, vuelve el idioma antiguo. Se acepta.
- Si el módulo no carga, el caso se abre igual con `showModal()`, sin animación.
- Los proyectos de la constelación también abren su caso, desde su miniatura. En móvil, el primer toque selecciona y el segundo abre, como en el lab. Las cuatro miniaturas del laboratorio no tienen nombre accesible en la demo; aquí llevan el nombre corto de su proyecto (5.1).
- jsdom no tiene `showModal()`: se añade un sustituto a `setupBrowserApis.js` (commit 15).

### 4.6 Pausa
- El botón de la barra y el de la cabecera usan el mismo proveedor. Pausar detiene la constelación y, en `flow`, deja las capturas compiladas. Lo ligado al scroll no se para, como dice la spec.

## 5. Textos para revisar

Aprobados por el usuario el 2026-12-30. El español sale del anexo de la spec, salvo lo anotado bajo la tabla.

### 5.1 Línea corta y viñetas

| Parada | Español | Inglés |
|---|---|---|
| **01 TuyTu Tech** · línea | La web pública de una startup, de principio a fin: un único Worker sirve la página y la API. | A startup's public website, end to end: a single Worker serves both the page and the API. |
| viñeta 1 | Formularios validados con Zod y protegidos con Turnstile | Forms validated with Zod and protected with Turnstile |
| viñeta 2 | Tests que vigilan la política de seguridad | Tests that guard the security policy |
| **02 DataInsight AI** · línea | Convierte un CSV en un informe con gráficos, hallazgos comprobados y previsión. | Turns a CSV into a report with charts, verified findings and a forecast. |
| viñeta 1 | Las cifras que redacta la IA se comprueban contra los datos | The figures the AI writes are checked against the data |
| viñeta 2 | Previsión con su margen de error medido | A forecast with its margin of error measured |
| **03 Chatbot RAG** (EN: RAG Chatbot) · línea | Responde preguntas sobre tus PDF. | Answers questions about your PDFs. |
| viñeta 1 | Funciona en la nube con Gemini o en local con Ollama | Runs in the cloud with Gemini or locally with Ollama |
| viñeta 2 | Recuerda la conversación | Remembers the conversation |
| **04 Pets** · línea | Encuentra cuidador para tu mascota, con mapa, reservas y chat. | Find a sitter for your pet, with a map, bookings and chat. |
| viñeta 1 | Búsqueda por ubicación, servicio y fechas | Search by location, service and dates |
| viñeta 2 | Chat en tiempo real | Real-time chat |
| **05 Cuadros de mando** (EN: Sales Dashboards) · línea | Utilidad y márgenes por país, producto y año. | Profit and margins by country, product and year. |
| viñeta 1 | Medidas en DAX y limpieza con Power Query | DAX measures and data cleaning with Power Query |
| viñeta 2 | Dos cuadros: rentabilidad en Power BI y ventas en Tableau | Two dashboards: profitability in Power BI and sales in Tableau |
| **LAB Laboratorio** (EN: Lab) · línea | Cuatro proyectos pequeños para aprender haciendo. | Four small projects for learning by doing. |
| viñeta 1 | YOLO: detección en imagen y vídeo | YOLO: detection in images and video |
| viñeta 2 | Email Automation: procesa las matrículas de alumnos que llegan por correo | Email Automation: processes student enrolments that arrive by email |
| viñeta 3 | Domótica: órdenes en lenguaje natural | Smart Home: commands in natural language |
| viñeta 4 | Iris: clasificación con una red neuronal | Iris: classification with a neural network |

Cambios del usuario sobre el anexo:
- TuyTu: se queda «startup».
- Pets: «ubicación» en vez de «ciudad», como en la captura.
- Cuadros de mando: la viñeta 2 es nueva. En el repositorio no hay SQL, y Power BI y Tableau usan datos distintos. Cambian también sus tecnologías destacadas.
- Email Automation: viñeta nueva.

Nombres cortos de los proyectos del laboratorio, para sus miniaturas y para «Proyectos: …»: YOLO · Email Automation · Domótica · Iris ML, y en inglés YOLO · Email Automation · Smart Home · Iris ML.

Tecnologías destacadas y direcciones, iguales en los dos idiomas, como en el anexo salvo las de Cuadros de mando. Todas las tecnologías están en `projects.ts`:

| Parada | Tecnologías | Dirección | Puente al siguiente | Botones |
|---|---|---|---|---|
| 01 | React · TypeScript · Cloudflare Workers · Supabase | tuytu.tech | TypeScript | Ver caso, Demo |
| 02 | Next.js · FastAPI · Celery · Claude API | ~/datainsight-ai | Python | Ver caso, Demo, Código |
| 03 | Python · LangChain · Chroma · Streamlit | ~/chatbot-rag | Docker | Ver caso, Demo, Código |
| 04 | Laravel · React · PostgreSQL · Docker | ~/plataforma-pets | ninguno | Ver caso, Código |
| 05 | Power BI · DAX · Power Query · Tableau | ~/cuadros-de-mando | ninguno | Ver caso, Demo, Código |
| LAB | Python · OpenCV · Robot Framework · Keras | ~/laboratorio | — | ninguno: cada nombre abre su caso |

### 5.2 Textos de la interfaz

| Dónde | Español | Inglés |
|---|---|---|
| Título de la sección (solo para lectores de pantalla, U14), y barra al entrar | Stack y proyectos | Stack and projects |
| Palabra de fondo (decorativa) | TRABAJO | WORK |
| Áreas | Frontend · Backend e infra · Datos · IA · Automatización | Frontend · Backend & infra · Data · AI · Automation |
| Contador durante una selección | 3 de 8 | 3 of 8 |
| Barra, entre dos proyectos | Siguiente: 02 DataInsight AI · comparten TypeScript | Next: 02 DataInsight AI · both use TypeScript |
| Barra, al final | ✓ Recorrido completo: explora el stack | ✓ Tour complete: explore the stack |
| Botones de la barra | Ir al stack · Saltar recorrido · Pausar animaciones | Go to the stack · Skip the tour · Pause animations |
| Nombre de la barra lateral | Proyectos | Projects |
| Botones del panel | Ver caso · Demo · Código | View case · Demo · Code |
| Añadido para lectores de pantalla | de TuyTu Tech | for TuyTu Tech |
| Descripciones para lectores de pantalla | Tecnologías: … / Proyectos: … | Technologies: … / Projects: … |
| Aviso en móvil | · Toca otra vez para abrir | · Tap again to open |
| Vista de caso | Volver · Tecnologías · Informe (PDF) | Back · Technologies · Report (PDF) |

Estados, «Informe (PDF)» y «Captura del proyecto» ya existen en `ui.projects` y se reutilizan.

## 6. Bloques, commits y paradas

Cada commit de comportamiento lleva sus tests y pasa por rojo y verde con el revisor.

**Bloque 1: la constelación con tus datos**
1. `docs: add the work chapter plan`
2. `build(deps): bump jsdom to 31.0.1` (tras tu instalación)
3. `chore: accept ES2023 and unused arguments starting with _` (`target` y `lib` del `tsconfig`; en ESLint, `argsIgnorePattern: '^_'` para TypeScript)
4. `feat(effects): copy the work chapter effects from the lab` (efectos, `src/lib`, `projectCode.ts` y `LAB_ORIGIN.md`)
5. `fix(data): move SQL from the dashboards to Pets` (U11, con el test que lo fijaba)
6. `feat(data): add the stack areas and the chapter texts` (`stack.ts`, `work.ts` y sus tests)
7. `feat(work): add the constellation after the hero` (HTML y CSS, a ancho completo, con el ancla `#proyectos`)
8. `feat(work): run the constellation` (carga aparte, StrictMode, pausa e idioma; `setupBrowserApis.js` gana los eventos de `document.fonts`, que la constelación escucha)

**⏸ Parada 1: ves la constelación con tus datos**, en los dos idiomas, en escritorio y en móvil. Las miniaturas aún no abren nada: eso llega en el commit 15. Hasta el bloque 3, las tarjetas actuales siguen debajo, sin el ancla, para que ningún commit deje la web sin los casos.

**Bloque 2: el recorrido entero**

9. `feat(work): add the project stops and the chapter bar` (paradas, panel, botones y barras, en modo `flow`)
10. `feat(work): pin the journey` (reserva del alto, recorrido, ventanas, compilación, títulos y barra, con los e2e de 4.3 y el test de `stopWindow`)
11. `feat(work): compile the captures in flow` (móvil, pantallas bajas y movimiento reducido)
12. `feat(work): keep the place when the language changes` (con los e2e de 4.4)
13. `test(e2e): cover the work chapter` (lo transversal: imán, saltos, tabulador y que todo cabe a 1024 × 600, 1366 × 650 y 1920 × 1000 en los dos idiomas)

**⏸ Parada 2: ves el recorrido entero.** «Ver caso» todavía no abre nada. Aquí también comparas la fluidez con la del lab.

**Bloque 3: la vista de caso**

14. `feat(work): read the open case from the URL` (`useCaseRoute`)
15. `feat(work): add the case view` (contenido de `projects.ts`, apertura, cierre, foco, historial y enlace directo, con sus e2e)
16. `feat(work): replace the project cards` (`Projects` deja de montarse; el fichero sigue)

**⏸ Parada 3: ves los casos**, y me dices qué ficheros se borran (punto 8).

**Bloque 4: cierre**

17. `refactor: remove the old projects section` (solo lo que apruebes)
18. `docs: close the work chapter` (README, `LAB_ORIGIN.md` y registro; `CLAUDE.md` también, aunque no está versionado)

**⏸ Parada 4: final**, con capturas a 375, 768, 1024 × 600, 1440 y 2560 px y la lista de revisión visual frente al lab.

El commit 4 es grande, pero son copias exactas que se comprueban con `md5sum`. El 7, el 10 y el 15 pueden pasar de 400 líneas por el CSS y el HTML; si es así, se parten por comportamiento.

## 7. Decisiones tomadas

El usuario aprobó las diez el 2026-12-30, con la recomendación.

- **D1. Cuándo se preparan las capturas.** La constelación y el recorrido arrancan al montar, como el hero: si esperaran al primer scroll, cortarían los saltos suaves y la constelación se quedaría sin su entrada. *Recomiendo* retrasar solo la preparación de las capturas (S-compile) hasta lo primero que ocurra: un scroll, el foco en el capítulo, un caso en la URL, una página que se abre ya bajada o 3 s. *Motivo:* el capítulo empieza justo debajo del hero, así que se analizarían durante su entrada y podrían quitarle fotogramas (U10). *Consecuencia:* la ventana se crea al arrancar y su captura, después, con los últimos valores de su parada; lo cubre el test de `stopWindow`. *Alternativa:* prepararlas al montar, como la demo, midiendo si se nota.
- **D2. URL al cerrar un caso abierto con enlace directo.** *Recomiendo* `#proyectos`, sin entrada nueva en el historial. *Motivo:* describe dónde queda la página y el botón atrás lleva a donde estabas antes. *Alternativa:* quitar el hash.
- **D3. Qué hay detrás de un caso abierto con enlace directo.** *Recomiendo* llevar la página a la parada de ese proyecto antes de abrir: con `goTo` en el recorrido y con un `scrollIntoView` instantáneo en `flow`, donde `goTo` no hace nada. `goTo` tarda 160 ms en mover la página y no avisa: hay que esperar a `onPhase` antes de abrir. *Motivo:* al cerrar, la ventana vuelve a su sitio y ves el proyecto, no el hero. *Alternativa:* quedarse arriba y cerrar con un fundido. Obliga a dejar el foco en la cabecera, porque devolverlo a «Ver caso» ya lleva la página a su parada.
- **D4. Filtro Web / Datos e IA y «¿Tienes un proyecto en mente?».** Desaparecen con las tarjetas. *Recomiendo* no reponerlos. *Motivo:* la constelación ya filtra por tecnología y Contacto tiene la misma llamada. *Alternativa:* poner la llamada al final del recorrido.
- **D5. Informe (PDF) y nota.** *Recomiendo* que salgan solo en el caso. *Motivo:* has fijado tres botones para el panel. *Consecuencia:* quien pulse «Demo» en el panel del Chatbot no verá el aviso de los 30 s. *Alternativa:* mostrar la nota también bajo los botones.
- **D6. Título del caso.** *Recomiendo* el largo de `projects.ts` («Chatbot RAG con LangChain») y el corto en el panel. *Motivo:* el largo no cabe en miniaturas ni barra. *Alternativa:* el corto en todas partes.
- **D7. Enlaces que cruzan el capítulo** («Saltar recorrido», y «Trayectoria» y «Contacto» de la cabecera). La web tiene `scroll-behavior: smooth`: pasarían por las seis paradas de golpe. *Recomiendo* que esos saltos sean instantáneos. *Motivo:* el lab pone un velo en los saltos largos por lo mismo. *Alternativa:* dejar el desplazamiento suave y verlo en la parada 2.
- **D8. Selector ES/EN en la barra del capítulo.** *Recomiendo* no añadirlo. *Motivo:* a 1024 px la barra ya lleva el texto y tres controles; el cambio a mitad funcionará igual. *Alternativa:* añadirlo solo desde 1280 px.
- **D9. Destino de «Saltar recorrido».** *Recomiendo* `#sobre-mi`, que pasa a ser la sección siguiente. *Alternativa:* `#experiencia`, el capítulo Trayectoria.
- **D10. e2e del lab.** *Recomiendo* dejar allí los de los efectos y traer aquí solo los de integración (commits 10, 12, 13 y 15). *Motivo:* igual que con el hero; los efectos son copias exactas. *Alternativa:* portar los del capítulo entero (838 líneas), con más tiempo de CI.

## 8. Tests que cambian y ficheros que dejan de usarse

**Tests existentes que cambian** (se avisa antes si aparece alguno más):

| Fichero | Cambio | Commit |
|---|---|---|
| `src/App.test.jsx` | `proyectos` sale de la lista de secciones a 1280 px y pasa a comprobarse a ancho completo | 7 |
| `src/pages/Home.test.jsx` | Los seis ids siguen igual. Se añade que `proyectos` va justo después de `inicio` | 7 |
| `src/i18n/ui.test.jsx` | Se añade que las claves del capítulo son las mismas en los dos idiomas | 7 |
| `e2e/hero.spec.js` | Habrá dos botones «Pausar animaciones»: sus búsquedas (líneas 49, 56, 100, 176 y 229) se limitan a la cabecera. Las capas de `block-reveal` (39, 41, 59, 64 y 193) se cuentan solo en el hero, porque los títulos del recorrido también las usan | 9 y 10 |
| `WorkChapter.test.jsx` y `WorkChapter.failedLoad.test.jsx` | Por U12: el ✓ se quita al leer una etiqueta. El recuento de `style` vuelve a no excluir nada (U14) | U12, U14 |
| `e2e/work.spec.js` (cambio de idioma) | Por U12: con la letra nueva, «Automatización · 6» cabe en una línea a 900 px. Se estrecha ese título para que siga ocupando dos; las aserciones no cambian | U12 |
| `WorkChapter.test.jsx`, `WorkChapter.failedLoad.test.jsx` y `WorkChapter.effects.test.jsx` | La barra del capítulo añade un segundo «Pausar animaciones», y las paradas, 18 enlaces: `aria-pressed` se busca solo en la constelación, los enlaces pasan de 9 a 27 y el clic de la pausa usa el primer botón | 9 |
| `e2e/anchors.spec.js` (desplazamiento suave) | Pulsaba el enlace entre la carga y la activación del desplazamiento suave, y fallaba a veces: ahora la espera. La aserción no cambia | 10 |
| `src/components/work/workEffects.test.js` (cambio de idioma) | `refreshTexts` recibe ahora los textos nuevos: cambia solo la llamada, ninguna aserción | 12 |
| `src/data/projects.model.test.ts` | El test de la línea 74 pasa a pedir SQL en Pets y no en Cuadros de mando. Diff aprobado por el usuario | 5 |
| `src/components/Projects.test.jsx` | Se retira con el componente. Pasan a los tests nuevos: capturas que existen, TuyTu sin «Código», informe, estados e inglés. Se pierden los del filtro (D4) | 16 y 17 |

`Hero.realEffects.test.jsx` monta la web entera y sus aserciones no cambian: en jsdom el capítulo queda en `flow`, sin capas ni lienzos. Necesita que el commit 8 amplíe `document.fonts` en `setupBrowserApis.js`; sin eso, la constelación lanza un error (comprobado por el revisor).

**Dejan de usarse** (no se borra nada sin tu permiso):
- `src/components/Projects.jsx` y `Projects.test.jsx`.
- En `ui.projects`, en los dos idiomas: `title`, `subtitle`, `filters`, `ctaQuestion` y `ctaButton`.
- `categories` en `projects.ts` y `ProjectCategory` en `types.ts`, que solo usaba el filtro. *Recomiendo* conservarlos: son datos correctos.
- De antes de este plan: `public/CV.pdf` no aparece en `src/`, `index.html` ni el README. Puede tener enlaces externos; no lo toco.

### Pendientes

- «Trayectoria ↓» lleva a `#experiencia` hasta que exista el capítulo Trayectoria (U21).

## 9. Riesgos

- **R1. Fluidez.** El lab pierde hasta un 3,2 % de fotogramas con las seis ventanas. El Portfolio añade el fondo WebGL del hero, que debe pararse fuera de pantalla. Se compara con el lab en la parada 2; si es peor, se busca la causa antes de seguir.
- **R2. Salto al cargar.** Lo cubre la reserva de 4.3. Es lo primero que se prueba en el commit 10.
- **R3. `position: sticky`.** Se rompe si un antepasado tiene `overflow: hidden`. Hoy no hay ninguno entre `App` y la sección; un e2e lo vigila.
- **R4. Textos en inglés más largos** en la barra y en los títulos de las áreas a 1024 × 600. Los e2e de tamaño van en los dos idiomas.
- **R5. Historial.** Cerrar con `history.back()` es asíncrono: abrir otro caso muy rápido o pulsar adelante a mitad del cierre necesita sus propios tests (commit 15). `scrollRestoration` solo se ha probado en Chromium.
- **R6. CSS global.** Los nombres del lab (`.window`, `.stage`, `.panel`, `.case`) son genéricos: van siempre bajo `.work` o `.case-dialog`.
- **R7. Sin probar en Safari ni en iPad.** Límite heredado del lab: allí `100vh` puede no ser el alto visible.
- **R8. Más peso.** Se anota el tamaño de los módulos antes y después; el inicial no debe crecer por GSAP ni por OGL.

## 10. Registro

- L1 (2026-12-30). Plan escrito. Comprobaciones del punto 2 repetidas en una copia: las cinco se confirman.
- L2 (2026-12-30). Revisión del plan: CAMBIOS (8 obligatorios y 8 sugerencias), aplicados todos. Lo más importante: D1 y D3 reescritas, cierre del caso sin que la página se mueva, lista de lo que escriben los efectos, `document.fonts` en los tests y los e2e en el commit de su comportamiento.
- L3 (2026-12-30). Segunda ronda: APROBADO, con 4 ajustes menores y una nota sobre D3, aplicados. Pendientes del usuario: textos (5), D1 a D10 e instalación de jsdom.
- L4 (2026-12-30). Plan aprobado, con los textos corregidos (5.1), D1 a D10 según la recomendación y U11, que añade el commit 5; los siguientes se renumeran. jsdom 31.0.1 instalado por el usuario. Aprobado también el diff de `projects.model.test.ts`.
- L5 (2026-12-30). Commits 1 a 5 hechos, con una sola revisión para los cinco: APROBADO, 587 de 587 y los 43 e2e en verde. En el 5, la segunda mitad del test (Cuadros de mando sin SQL) se comprobó con una mutación: SQL en los dos proyectos da rojo.
- L6 (2026-12-30). Commit 6: datos. Mutación: el id `yolo` da rojo. Los tamaños de las capturas se comprueban contra la cabecera de cada WebP. Revisión: APROBADO.
- L7 (2026-12-30). Commit 7: constelación en la página. Primera revisión: CAMBIOS (el segundo punto de las ventanas salía cortado y faltaban diferencias en `LAB_ORIGIN.md`), aplicados. Se añade un test que compara los nombres cortos con los de las paradas. Los rojos del 6 y del 7 se enseñaron al revisor junto con el verde, no antes. Para la revisión visual: con Ryver Sans a 14 px, «Next.js» se lee casi como «Nextjs».
- L8 (2026-12-30). Commit 8: efectos de la constelación. Rojo revisado: CAMBIOS (un e2e que no podía pasar, otro que no veía la entrada repetida y el caso de empezar en pausa), aplicados. Mutaciones, todas en rojo y deshechas: no rehacer la constelación al cambiar el idioma (líneas a 14,8 px de su punto), repetir la entrada, no contar la pausa inicial y no recoger el fallo de carga.
- L9 (2026-12-30). Peso: el módulo inicial pasa de 306,3 kB (commit 5) a 316,7 kB (commit 8), por el HTML y los datos del capítulo. GSAP va en un módulo compartido con el hero (70,6 kB) y el capítulo añade 13,4 kB, los dos fuera del inicial.
- L10 (2026-12-30). Para el commit 10: al abrir la web con un ancla en la URL (`#contacto`), la página se queda arriba, porque React pinta después. Ya pasaba antes de esta rama. El e2e de 4.3 lo exige, así que se arregla allí.
- L11 (2026-12-30). Commit fuera de la lista: más tiempo máximo para los tests de `effects`. `cell-progress.test.ts` tarda 0,5 s, pero superó los 5 s una vez con la máquina cargada, y es una copia exacta.
- L12 (2026-12-30). Parada 1 aprobada (U13). El aspecto de la constelación (U12) va antes que el resto del bloque 2, con una parada propia al acabarlo. Los tests ya escritos del ancla, las paradas y el recorrido esperan en `git stash`.
- L13 (2026-12-30). U12 en tres commits: stack, ventanas y palabra. Rojo: CAMBIOS en la primera ronda y APROBADO en la segunda. Lecturas del encargo: «normal» en los títulos es el peso, y siguen en mayúsculas; «escritorio» empieza en 860 px, donde salen las cinco columnas; en móvil la ventana conserva su caja y su dirección, y la letra sigue a 14 px. A 1024 y a 1366 px, «Cuadros de mando» ocupa dos líneas bajo su miniatura. La barra de cada ventana queda fuera del nombre accesible de su enlace. Mutaciones, todas en rojo y deshechas: punto sobre el nombre, título en dos líneas, etiqueta fuera de su ventana, fila sobre el stack, palabra delante de las piezas, otro ancho máximo y miniatura a 16/10.
- L14 (2026-12-30). Verde de U12, primera ronda: CAMBIOS. Entre 860 y 1023 px, un título pasaba a dos líneas al seleccionar y las líneas quedaban a unos 15 px de sus puntos (56 líneas a 860 px); el test lo descartaba. Ahora los títulos reservan esas dos líneas, las columnas no dependen de su contenido y el test mira también la selección a 860, 900, 960 y 1023 px. En móvil, el stack principal conserva su tamaño durante una selección: antes los nombres cambiaban de fila.
- L15 (2026-12-30). U14, rojo: CAMBIOS (la caja del texto no es la tinta de las letras) y corregido. El centro de cada palabra es una medida propia, porque T, O, W y K dejan aire distinto a los lados. En capturas de los cuatro tamaños, los dos márgenes se diferencian en 2 px como mucho. Hasta que esté la barra del capítulo, «Stack y proyectos» no se ve en ningún sitio.
- L16 (2026-12-31). Tests del ancla, las paradas y el recorrido recuperados con `git stash apply`: los 9 ficheros, idénticos a lo guardado.
- L17 (2026-12-31). Ancla de la URL (L10), en su commit. Hoy también se pierde el sitio al recargar a media página, por la misma causa: React pinta cuando el navegador ya ha buscado el sitio. Se pinta de una vez (`flushSync`) y el desplazamiento suave se activa dos fotogramas después de `load`; antes, el navegador iría al sitio poco a poco. Recargar con `#contacto`, que en la primera prueba fallaba a veces, sale bien 108 de 108 veces, con carga y con la CPU frenada.
- L18 (2026-12-31). Reparto del commit 9 y el 10: la barra lateral, «Ir al stack» y los saltos instantáneos (D7) van en el 10, porque solo sirven en el recorrido. Se quitan dos tests recuperados sobre la letra de 13 px: los sustituyen los de `e2e/work-look.spec.js` (U12).
- L19 (2026-12-31). Ancla: APROBADO. Cifras de la versión final, medidas por el revisor: el ancla y la recarga con `#contacto` salen bien 48 de 48 veces cada una, a 1280 y 390 px, con la CPU normal y frenada.
- L20 (2026-12-31). Commit 9. Rojo: APROBADO. En las capturas se vio que la regla que quita la dirección de las miniaturas alcanzaba también a la ventana grande; se añadió al test, en rojo, y se corrigió.
- L21 (2026-12-31). Commit 10. Rojo: CAMBIOS, aplicados. `work-look.spec.js` abría siempre sin movimiento y no veía el recorrido: ahora repite sus comprobaciones con él puesto, y mide la palabra. Los textos van en un tercer argumento de `startWorkEffects`, para no cambiar aserciones que ya tienen commit.
- L22 (2026-12-31). Commit 9, verde: CAMBIOS. Si se pulsa Intro mientras el navegador aún se desplaza para mostrar «Saltar recorrido», el salto se pierde a veces. El test de este commit espera a que la página pare; el fallo se arregla en el 10, con D7, y con un test que no espera.
- L23 (2026-12-31). Commit 10, verde. Rojo aprobado. Lo que ha salido al montarlo: «Ir al stack» se colaba con el teclado fuera del recorrido; a 1024 × 600, el sitio de la barra lateral partía dos títulos durante una selección, y por debajo de 1100 px las columnas tienen sus propios anchos; y los saltos de D7 insisten hasta que la página para, porque el navegador puede estar moviéndola para mostrar el enlace (120 de 120 con la CPU frenada ×6). Mutaciones, todas en rojo: no esperar a que la página pare, quitar la reserva, no retrasar las capturas, saltos suaves, un solo salto sin insistir y no devolver el sitio al encoger la ventana.
- L24 (2026-12-31). Commit 9 hecho (`986b217`). Commit 10, segunda ronda: el e2e de los saltos contaba como parte del salto el movimiento con el que el propio test trae el enlace a la vista; ahora anota desde el clic. La aserción no cambia. La revisión pide además, en commits propios antes del 11: que un error al arrancar los efectos devuelva la reserva del alto (hoy quedarían 11 pantallas sin proyectos), y que `hero.spec` anote las capas del título desde el principio, porque duran unos 720 ms y con mucha carga las buscaba tarde.
- L25 (2026-12-31). Commit 10 (`556942f`) y test del hero (`fec6f88`) hechos. Verde de tres commits: devolver la reserva si los efectos fallan al arrancar, capturas que se compilan solas en `flow` (11) y cambio de idioma a mitad del recorrido (12). En el 12, los títulos se rehacen antes de escribir la barra, que lee los nombres de ellos.
- L26 (2026-12-31). Commit 13: e2e de conjunto. Mutaciones en rojo: la parada sin su hueco para la barra lateral (6), sin imán y sin llevar la página al foco.
- L27 (2026-12-31). Fluidez frente al lab (`1c3fbdb`), los dos compilados y servidos igual, 1366 × 768 a 60 Hz, Chromium sin ventana, 8 s bajando y 8 s subiendo, dos veces cada uno por turnos. No sustituye a mirarlo en un equipo con gráfica integrada.
  - Sin frenar la CPU: Portfolio, 0 % de fotogramas perdidos; lab, 0,2 % bajando y 0 % subiendo.
  - CPU frenada ×6: Portfolio, 23-24 % bajando y 21 % subiendo; lab, 18-19 % y 17-19 %. Unos 0,3 ms más por fotograma (4,57 frente a 4,25-4,36 ms).
  - Los efectos escriben lo mismo en los dos, y quitar el hero, la palabra o las demás secciones no cambia la diferencia. La traza da más eventos por bajada (2.899 frente a 605), pero los escuchadores de transición de React quedan descartados como causa principal: sin ellos se recupera 1 punto como mucho (medido en la revisión). **La causa no se conoce.** U10 y R1 piden no empeorarla y buscar la causa antes de seguir: lo decide Borja en la parada 2.
  - Peso (R8), comprimido: `workEffects` 40,6 kB, aparte del inicial (`index`, 110,9 kB); GSAP y OGL, compartidos con el hero, 42,8 kB.
- L28 (2026-12-31). Parada 2 no aprobada: U17 a U22. Los cuatro tests que chocan con el 2a (`ProjectStops.test.jsx`, `work.test.ts`, `e2e/work.spec.js` y `e2e/work-look.spec.js`) cambian según los diffs que el usuario aprobó ese mismo día, tal como estaban. Por U18, `work-look.spec.js` cambia también en la forma de las miniaturas y en el ✓.
- L29 (2026-12-31). Añadidos del usuario al 2a: `role="list"` en las viñetas, porque Safari deja de anunciarlas sin su disco; el «>» con `content: ">" / ""` y `">"` de respaldo, para que no se lea; y quitar el campo `highlights`, que solo usaba el panel (también en `flow`; la vista de caso aún no existe). «TypeScript Next.js» se queda en el orden de los datos, aunque la captura lo tenga al revés.
- L30 (2026-12-31). Lecturas del 2a. En táctil la estela sigue, con un toque; solo se quita la frase. Al quitar la pausa, la línea ya leída no se vuelve a escribir. Bajo 1 no se dice nunca «100%». `flow` va en una sola columna en todos los anchos. Los bloques del registro son `ch` enteros; el redondeo lo hace el CSS (`round()`). La línea se vuelve a escribir cada vez que entra el panel, como en el prototipo.
- L31 (2026-12-31). Rojo del 2a, primera ronda: CAMBIOS. Siete e2e caían en la preparación y varias aserciones no podían fallar; corregidos, con tests nuevos de espacios, entradas, registro de una sola parada y `flow` en una columna.
- L32 (2026-12-31). Rojo aprobado en la tercera ronda del revisor, tras dos CAMBIOS. Al comparar con las capturas salieron diferencias que los tests no veían, con su rojo antes del arreglo: las letras se redondeaban a píxeles enteros y el registro partía en dos líneas (`text-rendering: geometricPrecision`); el número de las miniaturas va a 0,8 del nombre y con esquinas rectas; sus capturas, centradas; y una tecnología del Laboratorio enciende su ventana sin halo, como las demás.
- L33 (2026-12-31). La estela con `ghostMaxPasses: 0` aún hace una pasada sola tras 3 s con el ratón quieto: es del efecto del lab, y el prototipo hace lo mismo. No se toca.
- L34 (2026-12-31). «Saltar recorrido» de `tour.spec.js` agota sus 30 s con la suite e2e completa, también en `e74c8de` (33 s); solo, pasa en 13 a 22 s. No es del 2a. Queda en pendientes, a la espera del usuario.
- L35 (2026-12-31). **2a aprobado**, también el `test.slow()` de «Saltar recorrido» y el móvil, con Pets recortada. Se queda el punto lima de la tecnología seleccionada. Dos correcciones antes del 2b: el ✓ grueso y el número alineado con el nombre en las miniaturas; y en `flow`, el Laboratorio con cuatro celdas iguales de 1.89, como en escritorio. Ryver Sans no tiene ✓ (tampoco la del lab): el de la captura lo ponía una fuente del sistema, así que se dibuja con CSS, igual en todas partes.
  El test de `flow` de `e2e/work.spec.js` pide ahora 1.89 en las capturas del Laboratorio (diff aprobado). El de la estela espera hasta 15 s a que la imagen vuelva a quedar quieta: con la máquina cargada, 5 s no bastaban; la comprobación es la misma.
- L36 (2026-12-31). Diffs del 2b aprobados, con cambios: la constelación mide `free * 1.95` de ancho, como el prototipo y sin mínimo; el texto de la barra deja al menos 8 px hasta las estrellas; test del isotipo (nombre y `#inicio`); y en inglés, «Startup website», «AI-powered data reports» (si no cabe a 1024, «Data reports with AI») y «AI for your documents». Aprobados también el ✓ con CSS y la barra oculta en `flow` hasta que llega el teclado.
- L37 (2026-12-31). Lecturas del 2b, a enseñar en la parada. El texto de la barra conserva 18 letras de ancho también a 1100 px o menos: con las 16,5 del prototipo, «Datos e informes con IA» se corta 7 px a 1024, y en su captura ya sale cortado. El punto luminoso que viaja por la línea no se ve hasta que el lab tenga `onTravel`: la línea se enciende de estrella en estrella, y una sola función (`place`, en `chapterBar.ts`) queda lista para colocarlo.
- L38 (2026-12-31). Rojo del 2b, primera ronda: CAMBIOS. El revisor estropeó el borrador de ocho maneras (líneas, satélites, destello, cambio de ancho, limpieza, motas, letras y números) sin que ningún test lo notara, y cuatro tests caían en la preparación. Añadidas esas comprobaciones, cada una con su mutación.
- L39 (2027-01-01). Rojo del 2b **aprobado** por el revisor en la segunda ronda. El usuario autoriza a completar todo el plan sin parar entre bloques (sin push, merge ni stash, que no nombró). Estado al parar: los tests del 2b están en el árbol, sin commit y en rojo; su código está probado en una copia y guardado en `referencia-trabajo/estado-2b/codigo-2b.patch`. Siguiente: aplicarlo, pasar lint, tipos, unitarios y la suite e2e entera, revisión y commit; después, 2c (medidas del prototipo en `m-proto.txt`) y el bloque 3.
  Sin comprobar: el último ajuste de `chapter-bar.spec.js` («go together», la medida del cambio de ancho dentro de `expect.poll`, recomendado por el revisor). Playwright se quedó colgado al arrancar en la copia; en el repo arranca bien. Se prueba al aplicar el código.
- L40 (2027-01-01). Código del 2b aplicado. Lint y tipos limpios, 725 tests unitarios y 193 de 194 e2e; «go together» (L39) pasa 12 de 12 veces. El que falla es un fallo del test, no de la barra: «queda un solo texto» se cumplía antes de que el texto empezara a rodar. Ahora se pide a la vez que haya uno y que sea el esperado.
  Los cuelgues de Playwright al arrancar son de este WSL: su comprobación del puerto libre a veces no recibe respuesta. Aquí se sirve la web aparte; `playwright.config.js` no cambia.
- L41 (2027-01-01). Verde del 2b: CAMBIOS, aplicados con su rojo. El teclado llegaba a la barra antes de que la constelación se viera, que es lo que arranca la entrada, y el foco caía en controles con opacidad 0. Ahora la entrada termina en cuanto el foco entra en la barra; `DISENO.md` no lo dice. Con movimiento reducido, el bloque lima de los controles aparece sin barrer.
- L42 (2027-01-01). Rojo y verde del 2c, según la sección 3 de `DISENO.md` y las medidas del prototipo: stack principal en Ryver Sans 700, 1,42 veces el tamaño y fila 1,34 veces más alta, sin cambiar de letra durante una selección; los demás nombres, en `#92968a` en reposo; cinco columnas iguales con 24 px entre ellas; márgenes de la referencia; y TRABAJO a 23,4 % del ancho, con un 14 % bajo el borde. Lecturas:
  - En móvil se aplica lo mismo al stack principal (letra, tamaño y color); las filas siguen saliendo solas.
  - La palabra sigue centrada por su tinta (U14), y WORK usa la misma letra.
  - Los nombres medían un 13 % más que en la captura: los botones no heredan `text-rendering` y redondean cada letra a píxeles. Tiene su test.
  - Entre 860 y 1023 px, que el prototipo no cubre, siguen las columnas propias y el sitio para dos líneas en los títulos.
  - Con menos de 650 px de alto, que el prototipo tampoco cubre, las columnas se estrechan con el alto y los títulos pasan a 11 px: a 1366 × 600 dos se montaban durante una selección. Por debajo de 600 px, ya fuera del recorrido, tienen además sitio para dos líneas, y las estrellas no se mueven (hallazgos del revisor; tienen su test).
  - Diferencias con la captura a 1440: unos 7 px a la derecha, por el hueco de la barra de desplazamiento de la captura, y unos 5 px en vertical, porque en el prototipo los puntos grandes ensanchan su fila y aquí todas miden lo mismo (U12).
  - Cambian tests con commit: `work-look.spec.js` (medidas que sustituye el 2c) y `work.spec.js` (el título que se estrecha para ocupar dos líneas pasa de 125 a 110 px, porque su letra es menor; las aserciones no cambian).
- L43 (2027-01-01). Bloque 3: la vista de caso, según 4.5. Lecturas y diferencias con el plan:
  - La tecla Escape, el foco y el bloqueo del scroll están en `CaseDialog.jsx`, y no en `caseView.ts`, porque también hacen falta cuando el módulo no carga. Escape se escucha en la fase de captura: por eso ya no importa el orden de creación con la constelación (4.1).
  - El módulo de la animación se pide al montar. Si el caso se abre antes de que llegue, ese caso se abre y se cierra sin animación.
  - De un caso a otro por la URL (escribiéndola a mano), cerrar deja la página en `#proyectos` y no en el primer caso.
  - Con enlace directo, la página va a la parada y el caso espera a que la ventana esté en su sitio, 3 s como mucho.
  - Aspecto: no hay diseño aprobado de la vista abierta. Sigue el del proyecto abierto (barra con los tres puntos y la dirección, letra, verde y botones), con la captura entera a un 62 % del alto como máximo. La dirección es la de su parada: los cuatro del laboratorio comparten `~/laboratorio`.
  - Además de `hashchange` se escucha `popstate`: Chromium no lanza el primero entre dos entradas con distinto `?lang=`, y el caso no se abría o se quedaba atascado (hallazgo del revisor).
  - Con enlace directo no se usa `goTo`, sino un salto directo al reposo de la parada: el salto largo del efecto no se puede cortar, y quien pulsaba «Contacto» mientras tanto acababa en el proyecto (hallazgo del revisor).
  - Con el botón adelante, el foco vuelve al último enlace que abrió ese caso, y no siempre al «Ver caso». Si ese enlace no puede recibirlo, como una miniatura durante el recorrido, va al «Ver caso». Si era el de un panel y la página está ya en otro sitio, al cerrar va a esa parada: el foco siempre está a la vista.
  - Una recarga con un caso abierto desde la constelación deja la página en la parada de ese proyecto.
- L44 (2027-01-01). Commit 16: las tarjetas dejan de montarse. Cambia `Home.test.jsx`, como estaba previsto. `Projects.jsx`, su test y sus textos siguen en el repo hasta que el usuario decida (punto 8).
- L45 (2027-01-01). Aparte: con la máquina muy cargada, `npm test` podía acabar con error aunque pasaran todos los tests, por un intervalo de ScrollTrigger que seguía vivo con jsdom ya desmontado. Ahora cada fichero de tests para los suyos al terminar.
- L46 (2027-01-01). El README se adelanta: describe ya el capítulo, sin esperar a la decisión sobre los ficheros viejos.
- L47 (2027-01-01). U23 y U24. Diffs de los tests que cambian, aprobados por el usuario con dos cambios: las etiquetas dicen lo mismo que las viñetas, y el test del foco no se elimina, sino que se adapta a las capturas y a los nombres. Se abre YOLO desde cada uno, la ventana pasa de recorrido a `flow` (y al revés) y al cerrar el foco vuelve a lo que la abrió, entero a la vista. Otro test hace lo mismo con el botón adelante y la página en otro sitio. Los comportamientos nuevos están en `e2e/stop-links.spec.js`.
  Lecturas: con el teclado, pulsar una ventana lleva también el foco al primer enlace del texto de su parada, porque la constelación queda `inert` durante el recorrido; y volver atrás o recargar en la dirección de una parada deja la página donde estaba, sin llevarla otra vez.
- L48 (2027-01-01). Rojo de U23, primera ronda: CAMBIOS. El borrador aprobado perdía o debilitaba tres aserciones que no se habían contado al usuario: la URL tras el segundo toque en móvil, el estado de la ficha según `projects.ts` y que el primer toque no abre ninguna. Restauradas. Tampoco se había contado que otros dos tests de `case.spec.js` abren ahora desde un nombre del Laboratorio, y no desde la constelación; uno de ellos («Escape… pinned») pasa por eso a la medida de móvil.
  Hallazgos al escribir el código: si los efectos no cargaban, quien pedía una parada después de ese fallo se quedaba esperando; y una captura cuya ventana no está en su sitio no puede recibir el foco, que va entonces a su nombre.
- L49 (2027-01-01). U24: borrados `Projects.jsx`, su test y sus textos (título, subtítulo, filtros y llamada a contactar). Se conservan `categories` en los datos y los textos de estado, captura e informe, que usa el capítulo.
- L50 (2027-01-01). Ajuste de la barra, pedido por el usuario: las seis estrellas bajan a .52, .38, .54, .39, .52 y .38 del alto. Los puntos que rodean a la actual quedan a 11,1 px o más del borde de arriba en cualquier punto de su giro (15,2 a 2560). Diff de `chapter-bar.spec.js` aprobado, con un test nuevo de las distancias; después se le añadió la espera a que la página reaccione, sin cambiar ninguna aserción, porque a 1024 fallaba 5 de 12 veces (hallazgo del revisor).
- L51 (2027-01-01). Ajuste de la constelación, pedido por el usuario: en escritorio, cuatro columnas iguales y la última de 11,9 veces la letra de los nombres, para que el título de Automatización acabe donde la ventana del Laboratorio. Entre el título y el final de la ventana quedan 0,3 px a 1440 y 2560 (la medida incluye el espacio tras la última letra) y 20 a 1024, no los 15 pedidos, porque ahí los títulos miden 11 px: aceptado. De 860 a 1023 px y en móvil no cambia nada. Diff de `work-look.spec.js` aprobado, con un test nuevo. Las capturas de `referencia-trabajo/` son anteriores a L50 y L51.
- L52 (2027-01-01). Ajuste pedido por el usuario: la letra del stack mira también el ancho (`min(…, 1.17vw)`). A 1024 × 1366 pasa de 16 a 12 px, y el menor hueco entre una columna y la siguiente, de −33 a 22 px. A 1024 × 600, 1366 × 650, 1440 × 800, 1920 × 1000 y 2560 × 1271 es la misma de antes, y la fila no cambia en ninguna. Test nuevo a 1024 × 1366, en los dos idiomas; no cambia ninguno de los que había. El título que crece al seleccionar y su distancia a la ventana entre 1024 y 1200 px se quedan como están.
- L53 (2027-01-01). Pedido por el usuario: los nombres bajo las miniaturas llevan el mismo tope por ancho (1.17vw), sin bajar de 12 px. A 1024 × 1366, 1100 × 1400 y 1200 × 1600 caben todos bajo su ventana, en los dos idiomas y con el ✓; solo «Cuadros de mando» («Sales Dashboards») usa dos líneas, como a 1024 × 600. Antes sobresalían hasta 26 px. En los cinco tamaños de L52 no cambia nada. Sale de Pendientes. También por el tope de L52, en ventanas estrechas y altas el título de Automatización queda más cerca del final de la ventana del Laboratorio. **El aspecto queda cerrado**: se espera al efecto de scroll nuevo del lab.
- L54 (2027-01-01). Copiado el efecto de scroll nuevo del lab (`main` en `dda01d0`), pedido por el usuario: cambian seis ficheros de `scroll-tour`, y hay cuatro nuevos (`tour-change.ts`, su test, `tour-leave.ts` y `tour-view.ts`). Ninguna copia se ha editado. Un cambio de proyecto va ahora por fases y dura 4,3 s: dos tests de `tour.spec.js` y `stop-links.spec.js` esperan hasta 15 s, con las mismas aserciones.
  - **Punto de la barra:** `onTravel` llama a `place`, y `show` ya no lo hace. La línea hacia el proyecto siguiente se enciende según avanza el recorrido, también en el reposo (al 74 %). Cambia por eso una aserción de `chapter-bar.spec.js`, aprobada de antemano.
  - **Enlaces de fuera (cabecera y hero):** siguen saltando al momento, también durante un cambio. Hallazgo: si la página se estaba deslizando al pulsar el enlace, `pageMoves.js` guardaba como propio el `scroll-behavior: auto` que pone el efecto, y la web perdía el desplazamiento suave hasta recargar. Ahora el salto empieza después de que el efecto oiga el clic y suelte la página.
  - **`showStop`:** 0,47 s a un proyecto vecino, porque lo que se ve persigue a la página, y menos de 0,1 s a uno lejano. Los 3 s bastan. Su comentario se corrige.
  - **Ventanas de la constelación:** con ratón, el cambio por fases; con Intro manda el salto del foco, que acaba en su proyecto con el foco a la vista.
  - **`tourRoom.js`:** sus valores son los del efecto, y un test nuevo los compara.
  - Por el tope de L53, la letra de los nombres baja también a 1024 × 768, 1280 × 1000 y 1366 × 1024 (de 0,5 a 1,7 px) y a 860 × 1200 (de 17 a 12 px), donde caben mejor.
- L55 (2027-01-01). Repetido 120 veces, con 12 procesos, el test intermitente de «Contacto» sobre el efecto nuevo: 13 fallos, siempre a 4644 px. El revisor lo repitió igual: 11 de 120 con el efecto nuevo y 11 de 120 en `66ad317`. Causa encontrada: en las 120 repeticiones de otra pasada el caso ya estaba abierto al pulsar, y no la página de camino a su proyecto, como dice su nombre. Al cerrarse, el caso devuelve el foco a su enlace del panel, y el recorrido lleva la página adonde está el foco. Con el caso recién abierto, el salto a «Contacto» aún insiste y gana; pulsando 300 ms después o más, acaba siempre en el Laboratorio (18 de 18). No es del efecto nuevo ni de un enlace concreto: pasa igual en `66ad317` al escribir otra dirección en el navegador.
- L56 (2027-01-01). `data-tour-leave` en el isotipo y en «Trayectoria»: en el recorrido los lleva el efecto, que cierra el proyecto abierto y mueve la página en 900 ms; `pageMoves.js` no actúa, porque el clic ya le llega atendido. En `flow` siguen saltando al momento. Diff de `tour.spec.js` aprobado: el caso de «Trayectoria» desde el capítulo deja de exigir el salto al momento y pasa a un test propio, sin nada que cerrar. Tests nuevos: los dos enlaces con un proyecto abierto, y un enlace de la cabecera pulsado a mitad de la salida.
- L57 (2027-01-01). Salir de un caso abierto hacia otra sección (L55), arreglado: el caso ya no devuelve el foco a su enlace y la página se queda en la sección.
  - **Cuándo es una salida:** no lo dice la dirección, porque dos entradas del historial pueden tener la misma. Cada entrada de la página lleva un nombre propio, y la del caso, el de la entrada desde la que se abrió. Volver a esa es un cierre normal: la página no se mueve y el foco vuelve al enlace, también si la dirección es `#contacto`. Cualquier otra es una salida.
  - **`dialog.close()`:** devuelve el foco por su cuenta a lo que lo tenía. En una salida se cierra con `body` en `inert` ese instante, y el navegador no puede dárselo a nada.
  - **Tabulador:** sigue desde el destino, como con un enlace normal. En Chromium, hacia una sección ya lo hace el navegador; al salir hacia la dirección de otro proyecto, que no es la de ningún elemento, no. Por eso el destino recibe el foco y lo suelta, sin mover la página.
  - **Hallazgo del revisor:** al reabrir un caso seguía apuntada la salida anterior, y si lo cerraba el propio navegador el foco se perdía. Corregido, con su test.
  - **Tests:** salir escribiendo otra dirección, con el caso abierto desde su enlace o por su dirección; con el botón adelante; hacia otro proyecto; sin la animación; y el cierre normal con la dirección de una sección, con Escape, «Volver» y atrás. El test intermitente de «Contacto» pulsa ahora en el primer fotograma en que la página va a su proyecto, y comprueba que el caso está aún cerrado.
