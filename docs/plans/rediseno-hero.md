# Plan: integrar el hero del lab (695825b) en el Portfolio

Rama: `feat/rediseno-hero` (desde `master` 48758c5). Origen: `~/proyectos/lab-efectos` en `695825b`, `demos/hero-intro` (solo lectura).
Estado: **aprobado el 2026-12-20**. Este documento es el registro que lee el revisor: las decisiones están en «Decisiones aprobadas» y el avance, en «Registro».

## Decisiones aprobadas (2026-12-20)

- D0. Punto 0: se acepta el texto corregido de CLAUDE.md, más una sección «Review workflow». Aplicado (CLAUDE.md no está versionado).
- D1. 11.7: se quitan los laterales y las filas de iconos de tecnologías.
- D2. 11.4: el código de la estela (`HERO_CODE`) queda en español en los dos idiomas.
- D3. El resto del punto 11, como se recomienda (11.1, 11.2, 11.3, 11.5, 11.6, 11.8, 11.9, 11.10, 11.11). Humo e2e con Playwright: sí (commit 15).
- D4. El repositorio sigue siendo público.

## Ajustes aprobados

- A1. Versiones exactas del lab (`package-lock.json` del lab): `@playwright/test@1.65.1` (no la 1.66.1, publicada hoy), `gsap@3.15.1`, `ogl@1.0.11`, `@fontsource/jetbrains-mono@5.3.0`.
- A2. `restoreMocks` solo para `src/effects/` y `src/lib/`: un proyecto aparte en `vitest.config.js`. Los tests existentes pasan sin cambios.
- A3. Si ESLint marca algo en las copias del lab, no se arregla en la copia: se escala.
- A4. Ningún borrado de ficheros sin aprobación del usuario, uno a uno.
- A5. Commit 12 incluye un test con los efectos reales montados que cambia de idioma y alterna la pausa varias veces: sin errores de React en la consola, una sola palabra, un solo canvas y la entrada terminada.
- A6. Al final, una lista de revisión visual para comparar el hero del Portfolio con el del lab.
- A7. El plan va en un commit propio (`docs: add the hero integration plan`) antes del commit 1, no junto a las dependencias.

## Pendientes antes del merge final de `rediseno`

- P1. En el lab (no desde este repositorio): añadir a `src/lib/image-shown.test.ts` dos tests, cada uno con su mutación que dé rojo: (a) cancelar después de `load()` mientras `decode()` está pendiente (mutación: quitar `if (!cancelled)`); (b) imagen ya cargada pero rota, `complete` con `naturalWidth` 0, que no llama al callback (mutación: quitar `&& img.naturalWidth > 0`). Después, volver a copiar `image-shown.ts` y `image-shown.test.ts` y actualizar sus md5 en `src/effects/LAB_ORIGIN.md` (L12).

- P2. En el lab, en la misma sesión que P1: añadir a `src/effects/block-reveal/block-reveal.test.ts` un test con el disparador por defecto: llamar a `play()`, dejar que se resuelvan las fuentes y comprobar que no hay revelación hasta entrar en el viewport; su mutación: quitar `if (!manual) return;` de `play()` (L13). Después, volver a copiar `block-reveal.test.ts` (y `block-reveal.ts` si cambia) y actualizar sus md5 en `LAB_ORIGIN.md` (L21).

- P3. La cabecera fija mide 72 px desde 1024 px y tapa 8 px de las demás secciones (anotado por el usuario en L39). Antes del commit 11 era por `<main>` con `pt-16` (64 px). Desde 1be498f `<main>` ya no tiene `pt-16` y el hero deja su propio sitio, así que la causa actual está en los saltos a anclas: `scroll-mt-16` (64 px) en `#sobre-mi`, `#competencias` y `#experiencia` (`src/pages/Home.jsx`), y aún menos sitio en `#proyectos` (`-scroll-mt-4`) y `#contacto` (`scroll-mt-2`). Se revisa con el rediseño de la cabecera o de esas secciones. **Resuelto (DD2, L62)**: la cabecera ya no es fija y las cinco secciones no tienen margen de salto.

## Cambios de alcance sobre el plan aprobado

- C1. Los sustitutos de `matchMedia`, `IntersectionObserver` y `ResizeObserver` para jsdom pasan del commit 2 al commit 12. Motivo: ningún efecto se monta hasta el commit 12, así que antes no hay nada que los use ni un rojo posible; los tests copiados del lab ya hacen sus propios stubs con `vi.stubGlobal`; y un stub global en `setupTests.js` llegaría también al proyecto `effects` y cambiaría el entorno de las copias. Aprobado por el revisor (L7) y por el usuario al aprobar el grupo 1–3.

- C2. Textos del hero (punto 8). El commit 8 solo añade claves: `hero.titleParts` (en lugar de cambiar `hero.title`), `hero.portraitAlt` (en lugar de cambiar `hero.photoAlt`), `hero.linePrefix`, `hero.words`, `hero.lineSentence`, `hero.credential` y `nav.pauseAnimations`. El texto de la línea superior ya existe (`hero.available`). Las claves antiguas (`title`, `photoAlt`, `scrollDown`, `followMe`, `goToContact`, `subtitle`, `description`) se quitan en el commit 11, junto con el marcado, y `portraitAlt` conserva ese nombre. Motivo: cambiarlas o quitarlas ahora cambiaría `Hero.test.jsx` antes de su parada del commit 11. Alternativa descartada: cambiar `title`/`photoAlt` en el commit 8 y tocar ya `Hero.test.jsx`. Los nombres de enlace `/github`, `/linkedin` y `/email` son iguales en los dos idiomas: van en el marcado del Hero (commit 11), no en `ui.jsx`, aunque el punto 8 los listaba entre los textos. Se le comunica al usuario en la parada de las traducciones.

- C3 (provisional). Botón de pausa en la cabecera, por encima de `xl` (1280 px): icono y texto; por debajo, solo el icono. Se revisa cuando la cabecera pase a los tres capítulos (Trabajo, Trayectoria, Contacto), sin «HABLEMOS». Lo definitivo, decidido por el usuario: el botón está siempre visible en la cabecera y nunca dentro del menú móvil; en móvil, solo el icono de pausa/reproducir, con el nombre accesible «Pausar animaciones» y `aria-pressed` (L33). **Revisada en L59, aprobada en L60 y aplicada (L61); ya no es provisional**: icono y texto desde `md` (768 px); por debajo, solo el icono.

- C4 (aprobado por el usuario en L39; aplicado en 1be498f). Fondo del hero. Antes del commit 11 el hero iba dentro de un contenedor de `Home.jsx` con `fondo.webp` de fondo y un degradado hacia abajo. El hero del lab se pinta sobre `#0b0d09` (el mismo color que usa code-trail para su capa) con su resplandor y su grano, sin imagen de fondo. Propuesta: el hero lleva su propio fondo `var(--color-bg)` y se quita ese contenedor de `Home.jsx`, así que `fondo.webp` deja de usarse. Alternativa: conservar el contenedor con `fondo.webp` detrás de un hero transparente, que ya no coincide con el lab y deja la capa de code-trail de otro color que la página.
- C5 (usuario, al aprobar el grupo 8–11). Commit pequeño nuevo en el grupo 12–14, el primero: el «●» antes de «Disponible…» va en un `<span aria-hidden="true">` para que los lectores de pantalla no lo lean, con su test (el nombre accesible del antetítulo no incluye el «●»). En el lab lo pone `.hero__eyebrow::before`; esa regla sale de `hero.css` y la diferencia se anota en `LAB_ORIGIN.md`.

## Decisiones de diseño

- DD1 (usuario, 2026-12-20). El rediseño es a ancho completo: «la web pasa a ocupar toda la pantalla, se quita el max-w-7xl»; «Primero el hero: ancho completo». El hero va a sangre, de borde a borde de la ventana, y las demás secciones se quedan en su contenedor de 1280 px hasta su rediseño. `hero.css` queda lo más parecido posible al del lab, cuya maquetación se revisó a ojo en viewports reales de hasta 2560 px. Lo único que se adapta es la altura de la cabecera del Portfolio (72 px desde 1024 px) en lugar de los 4rem del lab.
- Pendiente P3 (también en «Pendientes»): la cabecera mide 72 px desde 1024 px y tapa 8 px de las demás secciones; ya pasaba antes de este rediseño. Resuelto con DD2.
- DD2 (usuario, 2026-12-22; L59). Cabecera nueva: a ancho completo, transparente, encima del hero y con los márgenes de la cabecera del lab. No es fija: se va con el scroll. Contenido: marca (icono + BEM_DEV) · Trabajo · Trayectoria · Contacto · Pausar animaciones · ES/EN, sin «HABLEMOS». Destinos provisionales: `#proyectos`, `#experiencia` y `#contacto`. En móvil, la pausa (solo icono) y el idioma siempre visibles, fuera del menú; los tres enlaces, en el menú. Consecuencias: el hero vuelve a los 4rem de cabecera del lab en todos los anchos (deja de aplicarse la adaptación de 72 px de DD1) y se quita el margen de salto de las anclas (P3).
- DD3 (usuario, 2026-12-22; L59). Cada capítulo lleva su propia navegación. La barra del capítulo Trabajo incluirá también «Pausar animaciones», con la misma preferencia guardada (`portfolio-pause-animations`, a través de `PauseAnimationsProvider`).

## Forma de trabajar

- Este plan se lleva al día como registro (sección «Registro»).
- En cada rojo y antes de cada commit se llama al subagente `revisor` con la tarea, la decisión del plan, el diff y la salida de los tests. APROBADO: se sigue. CAMBIOS: se corrige y se vuelve a pedir revisión. ESCALAR: se para y se pregunta al usuario, con la pregunta en un párrafo aparte.
- Paradas: para instalar (se dan los comandos), al terminar cada grupo de commits (1–3, 4–7, 8–11, 12–14, 15–16) con un resumen breve, y ante cualquier push, merge o borrado.
- Nunca se hace push.

---

# Plan original (con los ajustes integrados)

Hechos comprobados: `master`, `rediseno` y `feat/rediseno-hero` apuntan al mismo commit (48758c5); el lab está limpio en 695825b; CLAUDE.md no está versionado (`cf59159 chore: stop tracking`).

## 0. CLAUDE.md: referencias que no existen (ninguna rama, ningún worktree) — HECHO (D0)

- L16-17 «CI runs lint, test and build»: el CI también ejecuta `npm run typecheck`, que falta en la lista de comandos (L7-14).
- L25-35: no existen las «motion islands», el bloque «Código» (01) ni el bloque «Trayectoria» (02), ni `BlockLabel`, `SectionDivider` ni `data-block`. El orden real es Hero, Sobre mí, Competencias, Experiencia, Proyectos, Contacto (`Home.jsx`, `NAV_LINKS` de `Header.jsx`).
- L37: el orden de las anclas no es el real (ver la línea anterior).
- L39-64 (sección Motion entera): no existen `src/motion/` (`gsap.js`, `MotionIsland.jsx`, `LenisRoot`, `HeadingRevealsMotion`, `MagneticMotion`, `ProjectsMotion`, `projectsMotionBridge.js`, `TechUsageMotion`, `HeroBlobs`, `heroWebGLSupport.js`, `scrollLock.js`) ni `usePrefersReducedMotion`. Hoy no hay ni gsap, ni lenis, ni ogl en `package.json`.
- L82: `src/i18n/localize.js` ahora es `localize.ts`.
- L100: `projects.js` ahora es `projects.ts` (con `types.ts`).
- L104-106: no existe `StackMarquee`. El Hero muestra filas de iconos (`#tecnologias`) con los 5 primeros elementos de cada grupo.
- L109-114: no existen `techAliases.js`, `stackStats.js` ni `stackStats.test.js`, ni el radar «Huella de stack» ni el gráfico «Tecnologías más usadas».
- L120-122: `index.css` empieza por `@import "tailwindcss";`, sin `source("..")` ni `@source not`.
- L123-129: no hay bloque `@theme` ni tokens. Los componentes usan `text-white`, `gray-*` y `lime-*`.
- L130-138: no existen `src/theme.test.js` ni `src/theme-usage.test.jsx`, ni el contorno base de `:focus-visible`.
- L159-163: no existe `mockMatchMedia`: `test-utils.jsx` solo exporta `renderInLanguage`, y `setupTests.js` no instala ningún `matchMedia`.
- L164-167: no hay islas lazy ni ScrollTrigger que precargar o eliminar.

Texto propuesto (sustituye a las líneas citadas; el resto sigue igual):
- Commands: añadir `npm run typecheck  # tsc --noEmit`; CI: «runs lint, typecheck, test and build».
- Architecture: `App.jsx → Header + Home.jsx + Footer` / `Home.jsx → Hero, About, Skills, Experience, Projects, Contact`; anclas `#inicio, #sobre-mi, #competencias, #experiencia, #proyectos, #contacto`.
- Motion: borrar la sección hasta que exista; se reescribirá en el commit de docs de este plan (efectos del lab).
- Data: `projects.ts` (+`types.ts`); `skills.js` «(Skills.jsx, and the first 5 items of each group for the Hero's icon rows)»; quitar `techAliases`/`stackStats`.
- Styling: «`index.css` imports Tailwind and declares the Ryver Sans `@font-face`s; no `@theme` tokens or guard tests yet».
- Testing: quitar `mockMatchMedia` y las islas lazy.

## 1. Inventario (lab → Portfolio)

- Efectos: `src/effects/{hero-intro (hero-intro.ts, mark.ts), block-reveal, word-rotate (+ word-rotate.css), code-trail (code-trail, code-layer, renderer, ogl-renderer, fake-renderer, mask-size)}` → la misma ruta en el Portfolio. `constellation` queda fuera.
- Helpers que importan (14): `effect, prefers-reduced-motion, prefers-no-hover, image-shown, pausable-timeout, fonts-ready, is-in-viewport, load-font, measure-lines, on-enter-viewport, on-resize, min-height-box, on-viewport-change, on-visibility-change` → `src/lib/`. Así los imports `../../lib/...` no cambian y los ficheros son idénticos byte a byte. No hacen falta `on-enter-visible`, `on-size-change`, `on-media-change` ni `on-fonts-loaded`.
- Demo: `index.html` (cabecera, marcado y script de `<head>`) → `Header.jsx`, `Hero.jsx` e `index.html`; `main.ts` → hook de React; `hero.css` → CSS del hero (punto 6); `code.ts` → `src/data/heroCode.ts`; `trail.ts` → constantes del hook (22, 50, 30). Fuera: `?debug`, `?delay` y los parámetros de URL.
- Foto: `demos/code-trail/borja.webp` (1200×2344, distinta de `Yop.webp`) → `public/borja.webp`.
- Fuentes: los 6 TTF de Ryver Sans son idénticos (md5) a los de `public/fonts/`, así que se reutilizan sin copiarlos. JetBrains Mono llega con `@fontsource/jetbrains-mono`.
- Icono y favicons: el `<svg>` de `bem-dev-header.svg` va en línea en `Header.jsx` (sustituye a `IconoB.webp`); `bem-dev-favicon-small.svg`, `bem-dev.ico` y `bem-dev-180.png` → `public/`, en lugar de `favicon-32.png`, `IconoB.webp` y `apple-touch-icon.png` (ver punto 11).

## 2. Cómo llega el código

- Copia literal con `cp`, más `src/effects/LAB_ORIGIN.md`: repositorio, commit `695825b`, lista de ficheros copiados con su md5 y la regla «no editar aquí: se cambia en el lab y se vuelve a copiar».
- Tests unitarios: sí, se copian (6 de efectos y 9 de helpers). Son la red que avisa si algo del Portfolio (versión de jsdom, Vitest 4 frente a 5) rompe un efecto. Riesgo: el lab usa `restoreMocks: true` en Vitest y el Portfolio no; se arregla con un proyecto aparte en `vitest.config.js` solo para `src/effects/` y `src/lib/` (A2), sin tocar las copias ni los tests existentes. Si ESLint marca algo en las copias, se escala (A3).
- e2e (94 tests de estos 4 efectos, más `canvas-frames.ts`): recomiendo que se queden en el lab, porque prueban el efecto en su demo y aquí no aportan nada. Para el Portfolio, una prueba de humo pequeña con Playwright (5-6 tests): la entrada termina y quita la marca, aparece el canvas, la pausa se guarda, el cambio de idioma cambia la lista y no hay errores en consola. Coste: devDep `@playwright/test`, unos 150 MB de Chromium en local y 1-2 min más de CI (`npx playwright install --with-deps chromium`, build y preview en `/PortFolio/`). Alternativa: solo el lab, coste 0, pero la integración (WebGL, base, fuentes) queda sin probar.

## 3. Compatibilidad TypeScript

- Diferencias: el lab usa `target`/`lib` ES2023, `noUnusedLocals`/`noUnusedParameters`, `allowImportingTsExtensions` y `allowArbitraryExtensions`, sin `strict`. El Portfolio usa ES2022, `strict: true`, `jsx`, `allowJs` y `resolveJsonModule`.
- Comprobado con el `tsc` 6.0.3 del Portfolio y su `tsconfig` (en el scratchpad, sin tocar ningún repo): los 4 efectos, `code.ts` y sus 6 tests compilan con 0 errores. No usan APIs de ES2023 (solo `.at()`, que es ES2022) ni imports con extensión `.ts`.
- Queda por verificar al copiar: ESLint (`tseslint.configs.recommended`) sobre las copias, y los tests con Vitest 4 y jsdom 29.

## 4. Dependencias (versiones instaladas en el lab)

- Commit 1: `npm install --save-exact gsap@3.15.1 ogl@1.0.11 @fontsource/jetbrains-mono@5.3.0` (A1)
- Commit 15: `npm install --save-exact -D @playwright/test@1.65.1 && npx playwright install chromium` (A1, D3)

## 5. React

- Un hook `useHeroEffects(refs)` en `Hero.jsx`, con un `useEffect` que crea, en la misma tarea y en este orden: `wordRotate` (en pausa), `codeTrail`, `blockReveal(name, {trigger:'manual'})` y `heroIntro(..., {immediate: paused})`. La limpieza llama a `destroy()` de los cuatro. Los efectos llegan por `import()` dinámico, así que gsap y ogl van en un chunk aparte (la red de 2500 ms del script de `<head>` cubre la espera).
- StrictMode (solo en desarrollo; ajustado en L44: el primer montaje de StrictMode no llega a crear efectos, así que se comprueba una sola instancia viva): montar, destruir y volver a montar. El primer `destroy()` adelanta los fundidos a su final y quita la marca; el segundo montaje crea instancias nuevas sobre un DOM limpio, porque `destroy` quita canvas, coberturas y listeners. Prueba: renderizar `<StrictMode><Hero/></StrictMode>` con los efectos simulados (`vi.mock`) y comprobar 2 `create` y 1 `destroy` por efecto, una sola instancia viva y que la marca ya no está. Otro test, con los efectos reales en jsdom (con `matchMedia` simulado), comprueba que tras el doble montaje queda exactamente un `<canvas>` o ninguno.
- Idioma (ajustado en L46: la `key` va en el `<span aria-hidden>` de dentro de la línea y `heroEffects` tiene `setWords`): `wordRotate` vive en su propio `useEffect([lang])`, y la línea lleva `key={lang}` para que React cree un nodo nuevo y la limpieza destruya el viejo sin pelearse con React por el texto. Como `heroIntro` guarda la instancia de la palabra que recibe, le paso un envoltorio estable (`pause`/`resume`/`destroy`) que reenvía a la instancia actual y recuerda si la entrada ya hizo `resume()`. La palabra nueva nace en pausa y se reanuda solo si la entrada ya la soltó y no hay pausa global.
- «Pausar animaciones»: un `PauseAnimationsProvider` en `main.jsx` con `{ paused, toggle }`, que lee y escribe `localStorage['portfolio-pause-animations']` (`"true"`/`"false"`, con `try/catch` como en el lab). El botón va en `Header`, con `aria-pressed`; el hook del Hero, en un `useEffect([paused])`, llama a `pause()`/`resume()` en la entrada, la palabra y la estela. El script de `<head>` lee la misma clave: un test lee `index.html` y comprueba que contiene la clave y `HERO_INTRO_PENDING_ATTR`, el sustituto del e2e del lab.

## 6. Estilos

- Recomendación: portar `hero.css` (448 líneas) como `src/components/hero.css`, importado desde `Hero.jsx`, con las clases BEM del lab (`.hero__*`, `.site-header__*`), sin traducirlo a utilidades de Tailwind. Así sigue siendo diffable con el lab y conserva los `clamp()`/`calc()` de la maqueta revisada a ojo. Los colores `--brand-*` pasan a un `@theme` de `index.css` (`--color-base: #0b0d09`, renombrado a `--color-bg` en L38, `--color-accent: #a3e635`…) y `hero.css` usa esas variables. Los `@font-face` de Ryver Sans existentes se quedan; se añaden las caras de reserva de JetBrains Mono y `@import '@fontsource/jetbrains-mono/400.css'`.
- Alternativa: reescribirlo todo en utilidades de Tailwind. Más idiomático, pero se pierde el diff con el lab y se vuelve a abrir la revisión visual.

## 7. Rutas bajo /PortFolio/

- Comprobado en `dist/`: Vite reescribe `url('/fonts/…')` de `index.css` a `/PortFolio/fonts/…`, así que las fuentes de `public/` siguen funcionando.
- Foto: `src={`${import.meta.env.BASE_URL}borja.webp`}`, como el resto de imágenes. Es del mismo origen, así que la textura WebGL no necesita CORS.
- Precargas y favicons en `index.html` con rutas relativas (`./fonts/RyverSans Black.ttf`, `./bem-dev.ico`), como ya hacía con `./favicon-32.png` (borrado en L51). La precarga de JetBrains Mono apunta a `./node_modules/@fontsource/...woff2` para que Vite le dé el mismo hash que al CSS (como en el lab); se verifica en `dist/`.
- El código de la estela es un módulo TS (`heroCode.ts`) empaquetado, sin ninguna petición.

## 8. Textos ES/EN (en `ui.jsx`, `hero` y `nav`)

- Nuevos: `hero.title` (las dos partes: «Desarrollador Full-Stack ·» / «Datos e IA aplicada»), `hero.linePrefix` («Construyo» / «I build»), `hero.words` (5 por idioma), `hero.lineSentence` (frase para lectores de pantalla), `hero.credential`, `nav.pauseAnimations`, `hero.photoAlt` nuevo y `/github`, `/linkedin` y `/email`.
- Se van: `scrollDown`, `followMe`, `subtitle` y `description`. Las traducciones EN las propongo yo y las revisas tú.
- `HERO_CODE`: español en las dos lenguas (decisión 11.4).

## 9. Tests existentes que cambian (no los toco ahora)

- `Hero.test.jsx`: «renders in English» busca `SCROLL DOWN`, `FOLLOW ME` y `Go to contact`, que desaparecen con los laterales, y el alt `Photo of Borja Escolano`. Los nombres de enlace `Ver proyectos`/`Descargar CV` cambian si el texto pasa a «VER PROYECTOS →» (punto 11.6). Además, al montar efectos en jsdom, `matchMedia`, `IntersectionObserver` y `ResizeObserver` no existen: o se simulan en `setupTests.js` (con movimiento reducido = efectos inertes) o los tests revientan. Los stubs llegan en el commit 12, con el test que los necesita (L7). Siguen valiendo: el h1, los ficheros de CV y el test de Footer.
- `Home.test.jsx`: renderiza el Hero, así que le afecta lo mismo de jsdom. Su aserción (`fondo-ondas.svg`) no cambia, salvo que el nuevo hero sustituya a `fondo.webp`.
- `Header.test.jsx`: sus aserciones (idioma, navegación, menú móvil) siguen valiendo; solo se añade la cobertura del botón de pausa y del icono en línea.
- `indexHtml.test.js`: sigue valiendo; se le añaden el script de `<head>` y los favicons.
- `LanguageContext.test.jsx`: no cambia.

## 10. Commits (uno por cambio, en orden)

0. `docs: add the hero integration plan` (este documento, en un commit propio, A7)
1. `chore(deps): add gsap, ogl and jetbrains-mono` (versiones exactas, A1)
2. `test: add a Vitest project for effects with restoreMocks` (A2: proyecto aparte para `src/effects/` y `src/lib/`; los tests existentes no cambian). Los stubs de jsdom pasan al commit 12 (L7).
3. `feat(lib): copy effect helpers from lab-efectos` (+ tests + `LAB_ORIGIN.md`)
4. `feat(effects): copy block-reveal` · 5. `word-rotate` · 6. `code-trail` · 7. `hero-intro` (cada uno con sus tests)
8. `feat(i18n): add redesigned hero texts`
9. `feat(motion): add pause-animations preference` (provider + localStorage + tests)
10. `feat(header): add brand icon and pause control`
11. `feat(hero): redesigned markup and styles` (sin efectos; actualiza `Hero.test`)
12. `feat(hero): run the entry, trail and word rotation` (hook + StrictMode + test A5)
13. `feat(hero): rotate words in the active language`
14. `feat(html): head mark script, font preloads and favicons`
15. `test(e2e): smoke the hero with Playwright` (aprobado, D3)
16. `docs: describe the hero effects` (sección Motion de CLAUDE.md, que no está versionado, y documentación versionada si hace falta) + lista de revisión visual (A6)

## 11. Decisiones que no salen del lab (recomendación · motivo · alternativa)

1. Helpers en `src/lib/` · copia idéntica al lab · `src/effects/lib/` con los imports editados.
2. Efectos por `import()` dinámico · gsap y ogl fuera del bundle inicial · import estático, que arranca antes pero pesa más en la primera carga.
3. e2e: humo mínimo aquí y el resto en el lab · (punto 2) · solo el lab.
4. `HERO_CODE` en español también en EN · es «código», con identificadores en español y el mismo dato · traducirlo (`name`, `role`…) con un `heroCode.en`.
5. CSS BEM portado + `@theme` · (punto 6) · todo en Tailwind.
6. Botones en mayúsculas con `text-transform` y flechas `aria-hidden` · los nombres accesibles siguen siendo «Ver proyectos»/«Descargar CV» · texto literal en mayúsculas.
7. Se quitan los laterales (teléfono, «Desliza abajo», «Sígueme») y las filas de iconos `#tecnologias` · la maqueta del lab no los tiene · conservarlos debajo del hero.
8. Favicons del lab en lugar de `IconoB.webp`/`favicon-32.png` · marca coherente con el icono nuevo · mantener los actuales.
9. Licencia de Ryver Sans: el lab la marca como pendiente, y esos mismos ficheros ya se publican hoy en gh-pages · revisarla antes de fusionar · cambiar de fuente.
10. Clave nueva `portfolio-pause-animations`, sin migrar la del lab · el lab nunca se publicó · ninguna.
11. Pausa global solo para los efectos del hero (no hay otros) · alcance mínimo · un contexto genérico para futuros efectos (es el mismo provider, así que ya vale).

## Lista de revisión visual (A6)

Cómo abrirlos lado a lado, a la misma anchura:
- Lab: `cd ~/proyectos/lab-efectos && npm run dev` → `http://localhost:5173/demos/hero-intro/`.
- Portfolio: `npm run build && npm run preview` → `http://localhost:4173/PortFolio/?lang=es`.
- Anchuras: 375, 768, 1024, 1280, 1440, 1920 y 2560 px. Recargar con caché vacía para ver la entrada desde el principio.

Entrada y efectos (lo mismo que en el lab):
- [ ] Primer fotograma: no aparece nada del hero antes de que empiece la entrada (sin parpadeo de texto o foto).
- [ ] Orden y ritmo de la entrada: resplandor, nombre revelado por bloques, foto, textos y línea de la palabra.
- [ ] «BEM_DEV»: tamaño, peso (Ryver Sans Black), posición y que no se corte a ninguna anchura.
- [ ] Palabra que rota: ritmo de escritura y borrado, cursor y que la línea no salte de altura.
- [ ] Estela de código sobre la foto: grosor, halo y opacidad, y el código en JetBrains Mono (en español en los dos idiomas, D2).
- [ ] Resplandor: color, tamaño y posición.
- [ ] Colores (`--color-bg`, `--color-accent`, `--color-ink`, `--color-muted`) y tipografías iguales a las del lab.

Diferencias propias del Portfolio:
- [ ] Antetítulo «● Disponible…»: el punto en el color de acento y bien alineado (ahora es un `<span>` y no `::before`).
- [ ] Credencial: longitud en español e inglés («VOCATIONAL MASTER'S · AI & Big Data · 2026»), que no se parta mal en móvil.
- [ ] Botones del hero en mayúsculas, con el mismo aspecto que en el lab.
- [ ] El hero ocupa toda la pantalla, con la cabecera de 64 px encima en todos los anchos (DD2).

Cabecera:
- [ ] Botón «Pausar animaciones»: aspecto del icono de pausa y de reproducir, estado pulsado (`aria-pressed`), foco con el teclado y `title` al pasar el ratón.
- [ ] Desde 768 px, icono y texto; por debajo, solo el icono (C3).
- [ ] Que la cabecera no se vea apretada a 320, 375, 768, 1024 y 1280 px, en ES y EN. A 768 px los enlaces se acercan (20 px de hueco) y por debajo de 360 px los botones ES/EN y los huecos son más pequeños (L61).
- [ ] Icono de marca en línea (`bem-dev-header.svg`) y favicons nuevos en la pestaña (también al añadir a la pantalla de inicio en iOS).
- [ ] Por encima de 1280 px, la cabecera va a sangre, con los márgenes del hero (DD2).
- [ ] Menú móvil abierto: panel opaco debajo de la barra, por encima del nombre y de la foto.

Anchura completa y desplazamiento:
- [ ] Hero a sangre a 1440, 1920 y 2560 px; el resto de secciones y el pie siguen en su contenedor de 1280 px.
- [ ] Con barra de desplazamiento clásica (Windows, o macOS con «mostrar siempre»): el tamaño del nombre y algunos anchos de `hero.css` usan `100vw`; comprobar que no hay scroll horizontal y que el nombre no se corta por la derecha.
- [ ] Al navegar a una sección, queda arriba del todo, sin cabecera encima (P3, resuelto).

Estados:
- [ ] Pausado (botón pulsado y al recargar): todo aparece en su estado final, la palabra quieta y la estela parada.
- [ ] Movimiento reducido (sistema o DevTools): sin entrada, ni rotación, ni estela; todo visible.
- [ ] Cambio de idioma a mitad de la entrada y después: la palabra pasa a la lista del idioma sin saltos.
- [ ] Sin JavaScript: se ve el `<noscript>` con el nombre, el puesto y los enlaces al CV, GitHub y LinkedIn; ni cabecera ni hero (L62). Revisar el texto.

## Registro

- L1 (2026-12-20) Plan aprobado con las decisiones D0–D4 y los ajustes A1–A6. Escrita la corrección de CLAUDE.md (punto 0 y «Review workflow»); además se corrige «Pure JSX/JavaScript — no TypeScript» en Key Notes, que ya no es cierto (hay `tsconfig.json` y `npm run typecheck`).
- L2 (2026-12-20) A1 verificado en el lab: `package-lock.json` y `node_modules` tienen `@playwright/test` 1.65.1, `gsap` 3.15.1, `ogl` 1.0.11 y `@fontsource/jetbrains-mono` 5.3.0. El lab usa Vitest ^5.1.0; el Portfolio, ^4.1.11.
- L3 (2026-12-20) Parada para instalar: comandos del commit 1 entregados al usuario. Siguiente: commit 1.
- L4 (2026-12-20) Instalación del commit 1 hecha por el usuario: `package.json` fija `gsap` 3.15.1, `ogl` 1.0.11 y `@fontsource/jetbrains-mono` 5.3.0 (comprobado también en `package-lock.json`). Ajuste A7: el plan va antes, en el commit 0.
- L5 (2026-12-20) Commit 0 `f8b4dcd` (revisor: APROBADO). Notas del revisor para más adelante: (1) cuando un commit de estilos toque `src/index.css`, añadir `@source not "../docs";` para que el plan no pueda meter clases en el CSS de producción (hoy no aporta ninguna: CSS idéntico); (2) antes del commit 15, dejar escrito si toca `.github/workflows/ci.yml` (riesgo de entorno); (3) en el commit 11, cada aserción que cambie en `Hero.test.jsx` debe salir de una decisión aprobada (D1, 11.6, punto 8) y anotarse en el cuerpo del commit.
- L6 (2026-12-20) Commit 1 hecho (revisor: APROBADO). Lock: solo las 3 entradas, integrity idéntica al lab, sin scripts de instalación. Licencias: ogl Unlicense, jetbrains-mono OFL-1.1, gsap «no charge» (gratuita, sin conflicto para un portfolio público). Siguiente: commit 2 (proyecto de Vitest para efectos, A2).
- L7 (2026-12-20) Commit 2, cambio de alcance (revisor: APROBADO, no hace falta escalar porque A2 solo habla de `restoreMocks`): se quitan los stubs de `matchMedia`/observers. Motivo: ningún efecto se monta hasta el commit 12, así que no hay consumidor ni rojo posible; los tests del lab hacen sus propios stubs con `vi.stubGlobal`, y un stub global en `setupTests.js` llegaría también al proyecto `effects` y cambiaría el entorno de las copias. Alternativa descartada: meterlos ya en `setupTests.js`. Los stubs llegan en el commit 12.
- L8 (2026-12-20) Commit 2: rojo con el canario `src/effects/vitest-project.test.ts` (propio del Portfolio): «AssertionError: expected true to be false», 1 fallo y 1 aprobado (revisor: APROBADO). Verde: `vitest.config.js` con `projects` `app` (66 tests, `exclude` = `configDefaults.exclude` + `src/effects/**` + `src/lib/**`) y `effects` (2 tests, `restoreMocks: true`), los dos con `extends: true`. Diferencia con el lab: `effects` hereda `setupTests.js` (jest-dom y cleanup de RTL), que el lab no tiene; es inocuo, porque no instala globales. Pendiente para LAB_ORIGIN.md (commit 3): marcar el canario como local y avisar de que recopiar la carpeta debe conservarlo. Pendiente para el commit 15: sacar la carpeta e2e de Playwright (`*.spec.ts`) del `include` de Vitest.
- L9 (2026-12-20) Commit 2 hecho (revisor: APROBADO): `app` 66 tests, `effects` 2, lint y typecheck en verde. Nota menor del revisor: el `include` de `effects` solo recoge `*.test.ts`; si llega un test propio en JSX a `src/effects/` o `src/lib/`, hay que ampliarlo. Siguiente: commit 3 (helpers + LAB_ORIGIN.md).
- L10 (2026-12-20) Commit 3, primer rojo rechazado (revisor: CAMBIOS): copiar solo los 9 tests falla al resolver el import, no en una aserción; solo demuestra que el `include` de `effects` recoge `src/lib/*.test.ts`. Rojo sustituto, como pidió el revisor: con los 14 helpers copiados, una mutación por helper con test, restaurando cada vez con `cp` desde el lab y `cmp`. Resultados (fichero: tests fallidos / total, primera aserción):
  - `prefers-no-hover` `(hover: none)`→`(hover: hover)`: 1/2, «expected false to be true».
  - `pausable-timeout` sin descontar el tiempo transcurrido: 2/4, «expected "vi.fn()" to be called once, but got 0 times».
  - `load-font` siempre devuelve la familia: 1/3, «expected '\'JetBrains Mono\', monospace' to be 'monospace'».
  - `on-enter-viewport` sin comprobar `isIntersecting`: 1/4, «expected "vi.fn()" to not be called at all».
  - `on-resize` avisa también en el primer informe: 3/3, «expected "vi.fn()" to not be called at all».
  - `min-height-box` sin el caso `border-box`: 1/2, «expected 83.5 to be 100.5».
  - `on-viewport-change` siempre `true`: 2/4, «expected [ [ true ], [ true ], [ true ] ] to deeply equal [ [ false ], [ true ], [ false ] ]».
  - `on-visibility-change` siempre visible: 2/3, «expected true to be false».
  - `image-shown`: tres mutaciones sueltas sobreviven (4/4 en verde): quitar `if (!cancelled)`, quitar `removeEventListener` y quitar `naturalWidth > 0`. Las dos primeras son guardas redundantes para el test de cancelar: quitando las dos a la vez, falla 1/4 («the returned function cancels the callback», «expected "vi.fn()" to not be called at all»). Huecos del test del lab, que no se arreglan aquí (A3, la copia no se edita): no prueba cancelar mientras `decode()` está pendiente, ni una imagen `complete` con `naturalWidth` 0 (imagen rota ya cargada).
  Verde: 14 helpers y 9 tests idénticos al lab (`cmp`; 23 md5 en `src/effects/LAB_ORIGIN.md`, `md5sum -c` correcto). `effects`: 29 tests de los helpers (mismo recuento por fichero que el lab) + 2 del canario = 31; `app`: 66. Lint 0 (nada que escalar por A3), typecheck 0, build 0, `GreenSock` en el bundle inicial: 0. Los 5 helpers sin test en el lab (`effect`, `prefers-reduced-motion`, `fonts-ready`, `is-in-viewport`, `measure-lines`) no tienen rojo posible aquí: se cubren de forma indirecta con los tests de efectos de los commits 4–7.
- L11 (2026-12-20) Commit 3 hecho (revisor: APROBADO; los supervivientes de `image-shown` no bloquean, quedan anotados). Recomendación del revisor para el lab (no bloquea): añadir a `image-shown.test.ts` dos tests, (a) cancelar después de `load()` con `decode()` pendiente y (b) imagen `complete` con `naturalWidth` 0 sin callback, y volver a copiar. Opcional: anotar esos huecos en `LAB_ORIGIN.md`. Fin del grupo 1–3: parada con resumen.
- L12 (2026-12-20) Grupo 1–3 aprobado por el usuario. Detalle del helper sin rojo: `image-shown` (`onImageShown`). Mutaciones probadas, cada una sola, y las tres dejan 4/4 en verde: (1) `if (!cancelled) cb();` → `cb();`; (2) quitar `img.removeEventListener('load', decode);`; (3) `img.complete && img.naturalWidth > 0` → `img.complete`. Por qué no las detecta: (1) y (2) son dos guardas que se cubren la una a la otra en el único test de cancelar, que llama a `stop()` antes de `load()`: el listener ya no está, así que da igual `cancelled`, y si el listener siguiera, `cancelled` frena el callback. Ningún test cancela con `decode()` ya en marcha, que es cuando solo `cancelled` protege. Quitando (1) y (2) a la vez, falla «the returned function cancels the callback». (3): `fakeImage` ata `naturalWidth` a `complete` (`complete ? 1200 : 0`), así que ningún test crea una imagen ya cargada pero rota. Queda como pendiente P1. Anotado el cambio de alcance C1 (antes solo en L7).
- L13 (2026-12-20) Commit 4 (block-reveal). Copia idéntica de `block-reveal.ts` y `block-reveal.test.ts` (`cmp`; 2 md5 más en `LAB_ORIGIN.md`, 25 en total, `md5sum -c` correcto). 39 tests, como en el lab. Rojo por mutación (script en el scratchpad, restaura con `cp` + `cmp` cada vez): `if (revealed || cleaned)`→`if (cleaned)`: 1/39, «expected [ Array(3) ] to have a length of 1 but got 3»; sin `if (!revealed)` antes de `renderCovers()` al cambiar el ancho: 2/39; sin `prefersReducedMotion()` en la salida temprana: 2/39; `transformOrigin` `right`→`left`: 1/39, «expected 'left center' to match /^right/». Superviviente: quitar `if (!manual) return;` de `play()` deja 39/39. Por qué: en los tests del disparador por defecto, `fontsReady` nunca se resuelve (`new Promise(() => {})`), así que `play()` solo guarda `playRequested` y nada lo consume; ningún test llama a `play()` con el disparador por defecto y luego deja que las fuentes terminen, que es cuando la mutación empezaría la revelación antes de entrar en el viewport. Hueco del test del lab, sin arreglar aquí (A3). Lint 0, typecheck 0, `app` 66, `effects` 70.
- L14 (2026-12-20) Commit 4 hecho (`8af2902`, revisor: APROBADO). Sobre el superviviente de block-reveal, el revisor dice que no se convierta en pendiente por mi cuenta (P1 lo pidió el usuario solo para image-shown): se pregunta al usuario en el resumen del grupo 4–7. Su recomendación: dejarlo solo anotado, porque el Portfolio usa `blockReveal` con `trigger: 'manual'` (punto 5) y ese camino no llega al hero.
- L15 (2026-12-20) Commit 5 (word-rotate). Copia idéntica de `word-rotate.ts`, `word-rotate.test.ts` y `word-rotate.css` (`cmp`; 3 md5 más, 28 en total). 25 tests, como en el lab. Rojo por mutación, 6 de 6: sin `!paused` en `running()`: 5/25, «expected true to be false»; `% (words.length - 1)` en el índice: 6/25; `reserveHeight()` sin `if (!destroyed)` tras las fuentes: 1/25, «destroy first: true: expected '81px' to be ''»; `destroy()` sin restaurar `htmlWord`: 1/25; sin filtrar la palabra repetida del HTML: 9/25; parpadeo sin `running()`: 4/25. Ningún superviviente.
- L16 (2026-12-20) Commit 5 hecho (`1abfb1f`, revisor: APROBADO; repitió las 6 mutaciones por su cuenta con el mismo resultado). Hallazgo del revisor, comprobado y no bloqueante: Tailwind 4 escanea todo lo que git no ignora, y el texto de los tests copiados llega al CSS de producción. `word-rotate.test.ts:703` («rounded up to the next 0.01 px») añade `.rounded{border-radius:.25rem}`, la única diferencia con el CSS de HEAD. Hoy no tiene efecto, porque nada usa la clase `rounded`, pero cada copia del lab puede añadir reglas que nadie eligió. Para el commit 11 (el que toca `src/index.css`), junto con lo pendiente de L5: `@source not "./effects"`, `@source not "./lib"` y `@source not "../docs"`, comparando el CSS generado con y sin las líneas `@source not`: solo deben desaparecer reglas que salen de `effects`, `lib` o `docs` (ningún `.ts` de `src/effects` ni de `src/lib` añade clases por `classList` o `className`, así que excluirlos no quita estilos usados). Las copias no se tocan (A3).
- L17 (2026-12-20) Commit 6 (code-trail). Copia idéntica de los 9 ficheros de `src/effects/code-trail/` (`cmp`; 9 md5 más, 37 en total). 53 tests (50 + 2 + 1), como en el lab. Rojo por mutación, 8 de 11: `photos.length !== 1`→`< 1`: 1/53; sin `if (intensity > 0)` al estampar: 8/53; fantasma sin `passes === 0`: 1/53; sin `pause()` cuando se pausa antes de arrancar: 1/53; un solo paso por segmento: 4/53; dibujar con la pestaña oculta: 1/53, «tab hidden: expected 1 to be +0»; intensidad sin el mínimo del 20 %: 2/53; `Math.ceil`→`Math.floor` en la máscara: 1/53. Supervivientes (53/53): (1) quitar el tope de 2 en `devicePixelRatio`; (2) quitar `renderer.onContextLost(() => instance.destroy())`; (3) `layoutCode` cortando con `.slice` en vez de por puntos de código (`Array.from`). Por qué: jsdom tiene `devicePixelRatio` 1 y ningún test unitario lo cambia ni dispara la pérdida de contexto; (1) y (2) sí los cubre el e2e del lab (`e2e/code-trail.spec.ts`, con `deviceScaleFactor` y la pérdida de contexto WebGL), que se queda en el lab (punto 2). (3): ningún test usa caracteres fuera del BMP; el `HERO_CODE` en español (D2) solo tiene caracteres del BMP, así que no afecta al hero. Huecos del lab, sin arreglar aquí (A3).
- L18 (2026-12-20) Commit 6 hecho (`392b499`, revisor: APROBADO; repitió 5 mutaciones y leyó el e2e del lab: `e2e/code-trail.spec.ts:582-605` prueba el tope de DPR con `deviceScaleFactor: 3`, y `:483-507` la pérdida de contexto con `WEBGL_lose_context`). Según el revisor, (1) y (2) no son huecos del lab, porque el e2e los cubre; (3) sí es un hueco unitario, sin efecto en el hero.
- L19 (2026-12-20) Commit 7 (hero-intro). Copia idéntica de `hero-intro.ts`, `hero-intro.test.ts` y `mark.ts` (`cmp`; 3 md5 más, 40 en total). 36 tests, como en el lab. Rojo por mutación, 7 de 7: sin `options.immediate`: 4/36, «expected 0.9995 to be 1»; sin escalonar los textos: 3/36, «expected [ 500, 500, … ] to deeply equal [ 500, 580, 660, 740, 820, 900 ]»; la palabra se reanuda siempre al final de la secuencia: 2/36; sin la guarda `started || stopped`: 4/36; `stop()` sin matar las llamadas pendientes: 8/36; destruir el nombre aunque ya se haya revelado: 2/36; arrancar aunque falte la marca en `<html>`: 1/36. `mark.ts` es solo la constante `HERO_INTRO_PENDING_ATTR`: el test la importa, así que una mutación ahí no puede dar rojo en este test. La comprobación de que coincide con el script de `<head>` es la del commit 14 (punto 5). Lint 0, typecheck 0, `app` 66, `effects` 184, build 0, `GreenSock` en el bundle inicial: 0.
- L20 (2026-12-20) Commit 7 hecho (`e22cd14`, revisor: APROBADO; probó 14 mutaciones más por su cuenta: 13 dan rojo en una aserción y 1 da `TypeError`). Superviviente que encontró el revisor: `hero-intro.ts:113-116` aplica los valores por defecto con `??` por valor, así que un `undefined` explícito no pisa el valor por defecto. La mutación `options[key] ?? value` → `key in options ? options[key] : value` deja 36/36: ningún test pasa una opción de tiempo con valor `undefined`. Hueco del lab, sin arreglar aquí (A3). Para el commit 12: el hook no debe pasar opciones de tiempo que puedan llegar como `undefined`, o debe probarlo él mismo. Fin del grupo 4–7: parada con resumen.
- L21 (2026-12-20) Grupo 4–7 aprobado por el usuario. P2 añadido a petición suya: «Sí: convierte el hueco de block-reveal en el pendiente P2, junto a P1 (los haremos en la misma sesión del lab antes del merge final de rediseno).» Paradas extra en el grupo 8–11, aunque el revisor apruebe: «Las traducciones al inglés de los textos nuevos: enséñamelas antes del commit 8.», «Los cambios en Hero.test.jsx (y cualquier otro test con commit) que vengan de quitar los laterales y las filas de iconos (decisión 11.7): enséñame el diff de las aserciones antes del commit 11.» y «Los ficheros que dejen de usarse (icono, favicons, foto antigua…): la lista, sin borrar nada; los borrados los apruebo uno a uno.»
- L22 (2026-12-20) Commit 8, rojo: `src/i18n/ui.test.jsx`, 5 fallos y 1 aprobado (la comprobación de claves iguales en los dos idiomas ya pasa y debe seguir pasando). Revisor: CAMBIOS. (1) Comprobar también que `words` no esté vacío: hecho. (2) Anotar C2: hecho. (3) Contar al usuario lo de los enlaces en la parada de las traducciones. (4) Fijar `portraitAlt` en español: se toma el del lab, «Retrato de Borja», comprobado literal en el test, y se le enseña al usuario junto con las traducciones.
- L23 (2026-12-20) Commit 8, verde (revisor: APROBADO; reprodujo el rojo en una copia de HEAD): `ui.test.jsx` 6/6, `app` 72, `effects` 184, lint, typecheck y build en verde, ningún test con commit cambiado. Parada pedida por el usuario: traducciones al inglés antes del commit. Para la lista de revisión visual (A6): el `credential` en inglés (63 caracteres frente a 53) puede partirse en otra línea con los `clamp()` de `hero.css`.
- L24 (2026-12-20) Textos aprobados por el usuario, con cambios: «hero.words (EN): "data analysis" → "data analytics". Actualiza también hero.lineSentence en inglés: "I build interfaces, end-to-end web products, tested APIs, data analytics and AI solutions."», «hero.credential (EN): "VOCATIONAL MASTER'S · AI & Big Data · 2026". El español se queda como está.» y «hero.portraitAlt: "Retrato de Borja Escolano" / "Portrait of Borja Escolano".» «El resto, como lo propones. C2 aprobado.» Aplicado, y el test fija ahora también los literales en inglés. Con el `credential` en inglés más corto, la nota de L23 para A6 pierde fuerza, pero se mantiene en la lista visual.
- L25 (2026-12-20) Commit 8 hecho (`71140db`) (revisor: APROBADO tras los cambios del usuario). Siguiente: commit 9 (preferencia de pausar animaciones).
- L26 (2026-12-20) Commit 9, rojo. Test `src/motion/PauseAnimationsContext.test.jsx` (7 casos: clave `portfolio-pause-animations` (11.10), sin valor = no pausado, `"true"` = pausado, otro valor = no pausado, alternar guarda `"true"`/`"false"`, con el almacenamiento bloqueado funciona durante la visita, sin provider no pausado y `toggle` no hace nada). Módulos creados solo con su forma (`pauseAnimations.js` con la clave y el contexto por defecto, un provider que solo pinta los hijos y `usePauseAnimations`), para que el rojo sea en aserciones y no al importar: 3 fallos y 4 aprobados, los 3 con `expect(element).toHaveAttribute("aria-pressed", "true")`. Los 4 que ya pasan describen el valor por defecto, que la forma ya da.
- L27 (2026-12-20) Commit 9, verde (rojo: revisor APROBADO). `pauseAnimations.js`: clave, `readPausedPreference()` (solo `"true"` pausa; con el almacenamiento bloqueado, no pausado) y `storePausedPreference()` con `try/catch`, y el contexto por defecto. Contexto por defecto sin provider (`paused: false`, `toggle` que no hace nada) en lugar de lanzar un error: mismo motivo que en i18n, que los componentes se pinten en tests aislados; alternativa descartada: lanzar un error fuera del provider. El provider guarda solo al alternar (no en un `useEffect`, así que la primera visita no escribe nada) y calcula el valor siguiente fuera del actualizador de `setState`. `main.jsx` monta `PauseAnimationsProvider` dentro de `LanguageProvider`; ningún test unitario lo cubre: lo cubren el test A5 del commit 12 y el humo e2e del commit 15 («la pausa se guarda»). Mutaciones (8 de 8 en rojo, restaurando desde copia con `cmp`): cambiar la clave: 1/7; `!== 'false'`: 3/7; `!= null`: 1/7 («is not paused for any stored value other than "true"»); `paused: true` por defecto: 1/7; sin `try/catch` al leer: 1/7; sin `try/catch` al guardar: 1/7 («works for the visit when storage is blocked»); sin guardar al alternar: 1/7; sin `setPaused`: 2/7. Lint 0, typecheck 0, build 0, `GreenSock` en el bundle inicial: 0.
- L28 (2026-12-20) Commit 9 hecho (`6752221`) (revisor: APROBADO). Nota menor del revisor: `toggle` calcula `!paused` sobre el valor del cierre; dos llamadas en el mismo lote darían el mismo valor, cosa que con un botón no pasa. Siguiente: commit 10 (icono de marca y botón de pausa en Header).
- L29 (2026-12-20) Commit 10, rojo. Bloque nuevo en `Header.test.jsx` (no cambia ninguna aserción existente): (1) el enlace de marca se llama «BEM_DEV», apunta a `#inicio`, no tiene `<img>` y lleva un `<svg>` con `aria-hidden="true"` y `focusable="false"`; (2) dos botones «Pausar animaciones» (barra de escritorio y barra móvil, fuera del menú, como el selector de idioma) con `aria-pressed`, que alternan los dos y guardan `"true"`, y que siguen siendo dos con el menú abierto; (3) con `"true"` guardado y `?lang=en`, los dos se llaman «Pause animations» y están pulsados. Resultado: 3 fallos y 3 aprobados (los 3 tests que ya había); los 3 fallan con `TestingLibraryElementError` al no encontrar el enlace o el botón por su nombre. Decisiones: el `<svg>` del lab va en línea tal cual (con sus `fill` en hex, porque el Portfolio aún no tiene tokens ni tests de colores); `IconoB.webp` sigue en uso como favicon en `index.html` hasta el commit 14, así que todavía no deja de usarse. Alternativas a los `fill` en hex: `fill="currentColor"` con el color desde CSS, o clases BEM de `hero.css` en el commit 11; se queda en hex para que el icono sea idéntico al del lab hasta que haya tokens. CLAUDE.md dice «Icons: `react-icons` only»: en el commit 16 hay que admitir el logotipo en línea.
- L30 (2026-12-20) Commit 10, rojo revisado (revisor: CAMBIOS). (1) El test solo pulsaba el botón de escritorio: ahora pulsa también el móvil y comprueba que los dos vuelven a `aria-pressed="false"` y que se guarda `"false"`. (2) Anotadas la alternativa a los `fill` en hex y la línea de CLAUDE.md para el commit 16. Para A6: aspecto del icono y del botón pulsado.
- L31 (2026-12-20) Commit 10, verde. `PauseAnimationsButton.jsx` (nuevo: `aria-pressed`, texto `t.nav.pauseAnimations`, mismo estilo de pastilla que `LanguageSwitch`) se pinta en la barra de escritorio y en la móvil, antes del selector de idioma. El icono de marca es el `<svg>` del lab en JSX (`fillRule`); sus `path` son idénticos a los del lab (`diff`). Header.test 6/6. Mutaciones (6 de 6 en rojo): sin el botón en la barra móvil: 2/6; sin `aria-hidden`: 1/6; sin `focusable="false"`: 1/6; sin `onClick`: 1/6; sin `aria-pressed`: 2/6; texto fijo en español: 1/6. Como los dos botones son el mismo componente, no cabe un botón móvil sin `onClick` por separado; el test pulsa los dos igualmente (L30). Lint 0, typecheck 0, `app` 83, `effects` 184, build 0, `GreenSock` en el bundle inicial: 0.
- L32 (2026-12-20) Commit 10, revisor: ESCALAR. Medido con Playwright sobre `dist/` (lo repetí yo con su script y sale igual): el header es `position: fixed` y su contenido mide 489 px en móvil (320–414 px de ancho), así que «EN» y el botón del menú quedan fuera de pantalla y el menú móvil no se puede abrir; a 1024 px mide 1223 y a 1280 mide 1323, y «HABLEMOS» queda cortado. Causa: el botón «Pausar animaciones» (unos 158 px, `whitespace-nowrap`) se suma a dos barras con `shrink-0`. jsdom no calcula maquetación, así que ningún test lo detecta. Commit 10 parado hasta la decisión del usuario.
- L33 (2026-12-20) Decisión del usuario sobre la cabecera: «la decisión de diseño es que el botón esté siempre visible en la cabecera y nunca dentro del menú móvil. Así que: Móvil (por debajo de md): solo el icono de pausa/reproducir, con el nombre accesible «Pausar animaciones» y aria-pressed. Definitivo. Escritorio: icono y texto a partir de xl (1280 px); por debajo, solo el icono. Provisional: anótalo en el plan como C3 […]. No quites «HABLEMOS» ahora. Añade al humo e2e del commit 15 la comprobación de que ningún control de la cabecera se sale de la pantalla a 375, 1024 y 1280 px. El aspecto del botón y del icono, a la lista de revisión visual.» Commit 15: se añade esa comprobación. A6: aspecto del botón y del icono.
- L34 (2026-12-20) Commit 10, después de L33. `PauseAnimationsButton`: icono `FaPause`/`FaPlay` (react-icons, `aria-hidden`), texto visible solo desde `xl` (`hidden xl:inline`), `aria-label` y `title` con «Pausar animaciones» en todos los tamaños, y `aria-pressed`. El test comprueba también que el icono va con `aria-hidden`. Medido con Playwright sobre `dist/` (script `header-fit.mjs` del scratchpad, `vite preview` mío, ya parado): con solo el icono, aún se salían el botón del menú a 320 px (24 px) y «HABLEMOS» a 1024 y 1280 px en español (62 y 63 px). En HEAD, «HABLEMOS» ya se salía 9 px a 1024 px en español (medido con una copia de HEAD en el scratchpad, ya borrada): era un fallo anterior. Para recuperar sitio sin quitar nada: margen lateral `px-4 sm:px-6`, hueco de la fila `gap-3 sm:gap-4` (antes `gap-6`), navegación `gap-3 xl:gap-6` (antes `gap-5 xl:gap-10`), grupo derecho de escritorio `gap-4` (antes `gap-8`) y grupo móvil `gap-2` (antes `gap-5`). Resultado: a 320, 375 (ES/EN), 768, 1023, 1024 (ES/EN), 1279 y 1280 (ES/EN) ningún control de la cabecera se sale (a 320 cabe justo). Mutaciones del botón: sin `onClick`, sin `aria-pressed` y sin `aria-hidden` en el icono dan rojo; quitar `aria-label` sobrevive: en jsdom el nombre sale del texto (no hay CSS) y en el navegador lo daría también `title`. Para el commit 15: comprobar en el navegador, a 375 px, que el botón se llama «Pausar animaciones» (`getByRole`). A6: los huecos más estrechos de la cabecera. Lint 0, typecheck 0, `app` 83, `effects` 184, `GreenSock` en el bundle inicial: 0.
- L35 (2026-12-20) Commit 10 hecho (`521f1bf`) (revisor: APROBADO; midió por su cuenta el desbordamiento y el nombre accesible en el navegador a 375, 1024 y 1280 px). Condición: contar en el resumen del grupo que los huecos son más estrechos y que de paso se corrige el desbordamiento previo de 9 px a 1024 px en español; se puede deshacer sin tocar ningún test. Siguiente: commit 11 (marcado y estilos del hero).
- L36 (2026-12-20) Commit 11, rojo. `Hero.test.jsx`: en el test en inglés se quitan las aserciones de «Go to contact», «SCROLL DOWN» y «FOLLOW ME» (laterales, 11.7), el alt pasa a «Portrait of Borja Escolano» (L24) y se añaden la frase de la línea animada, la credencial y el enlace «/email» a `#contacto`. Bloque nuevo: marcado del lab para los efectos (`data-hero`, `data-hero-glow` oculto, 6 `data-hero-text`, `data-hero-name` «BEM_DEV» oculto, figura con `data-code-trail` y la foto `borja.webp` 1200×2344 con «Retrato de Borja Escolano», línea con `data-word-rotate-word` «interfaces» y cursor), la frase completa para lectores de pantalla y la parte visible con `aria-hidden`, el título en dos partes, la credencial y los enlaces `/github`, `/linkedin` y `/email`, y que no hay laterales ni filas de iconos (`#tecnologias`, `tel:`, «DESLIZA ABAJO», «SÍGUEME»). Resultado: 5 fallos y 6 aprobados (11), todos en aserciones. Parada pedida por el usuario: diff de las aserciones y lista de ficheros sin uso antes del commit.
- L37 (2026-12-20) Commit 11, verde (sin commit todavía). Revisión del rojo: CAMBIOS, todos aplicados. (1) La frase completa no está dentro de `aria-hidden` y sí dentro de `[data-word-rotate]`. (2) `.hero` pone el fondo, el color y la fuente que el lab pone en `body`. (3) `--font-sans` y `--font-mono` van en el `@theme`. (4) Las 4 variables `--color-*` y `--font-mono` están en el CSS de `dist`. (5) `flecha.png` entra en la lista de ficheros sin uso. (6) Solo se quita `hero.followMe`, no `contact.followMe`. Un primer intento con una expresión que borró claves fuera de `hero` se deshizo con `git checkout` del fichero, que no tenía cambios previos. (7) `LAB_ORIGIN.md` comprueba también `public/` (41 md5 correctos) y lista las diferencias de `hero.css`. (8) `target="_blank"` y `fetchPriority` se conservan. En el navegador (Playwright sobre `vite preview`) aparecieron dos problemas que jsdom no ve. La cabecera se contaba dos veces (`<main>` tiene `pt-16` y el hero además sumaba su altura), así que la figura quedaba cortada 64 px. Y por encima de 1280 px «BEM_DEV» se salía, porque la página es `max-w-7xl` y el lab calcula con `vw`. Arreglo: unidades `--hero-vw`/`--hero-vh` y altura de cabecera 0, y 0,5rem desde 1024 px, donde la cabecera mide 72 px (ya tapaba 8 px antes). Medido: el hero acaba en el borde inferior de la pantalla y el nombre queda dentro a 860, 1024, 1280, 1440 y 1920; sin scroll horizontal a 375. Comparación del CSS con y sin `@source not`: solo desaparecen `.block`, `.ease-out`, `.gap-5`, `.resize`, `.rounded`, `.static`, `.sticky`, `.table`, `.uppercase` y `.xl\:gap-10`, y ninguna se usa en un `className` de la aplicación. C4 aplicado en `Home.jsx` en un trozo aislado, pendiente del usuario.
- L38 (2026-12-20) Revisión del verde: CAMBIOS. (1) Regresión: el token `--color-base` del `@theme` choca con `--text-base`, y Tailwind generaba `.text-base{color:var(--color-base)}` en lugar del tamaño de letra. El icono de cada competencia (`Skills.jsx:59`, `text-lime-400 text-base`) pasaba de 16 a 14 px. Ahora el token se llama `--color-bg` (en `index.css`, `hero.css` y `LAB_ORIGIN.md`), y en `dist` `.text-base` vuelve a llevar `font-size`. Regla: un token `--color-*` no puede llamarse como un tamaño de `--text-*` (`xs`, `sm`, `base`, `lg`, `xl`…). (2) Fallo de método de L37: solo comparé reglas que desaparecían con y sin `@source not`. Ahora comparo el CSS compilado de HEAD con el del árbol de trabajo, regla a regla, incluidas las que cambian de declaración. Cambian tres. (a) `:root,:host`: entran las 4 `--color-*` y cambian `--font-sans`/`--font-mono`; salen variables de utilidades que ya no se usan. (b) La variable inicial `--tw-ease` del reset. (c) 9 `@font-face` más, de JetBrains Mono y sus caras de reserva. Ninguna regla de clase cambia de declaración. Desaparecen 72 reglas de clase (el hero antiguo y las 10 de L37), y ninguna aparece en un `className` de la app. `--font-sans` no cambia nada visible: `html, body` ya fijan Ryver Sans en `index.css`, y ningún componente usa `font-sans`/`font-mono` ni `code`/`pre`/`kbd`. (3) Para la lista visual A6: con barra de scroll clásica, `1vw` la incluye y el nombre invade unos 17 px del margen lateral (igual que en el lab).
- L39 (2026-12-20) Corrección del usuario antes del commit 11, literal:
  > Antes del commit 11, una corrección: el hero va a ancho completo. Es una decisión de diseño ("la web pasa a ocupar toda la pantalla, se quita el max-w-7xl"; el plan dice "Primero el hero: ancho completo"), y la maquetación del lab se revisó a ojo en viewports reales de hasta 2560 px.
  > - Saca el hero del contenedor de 1280 px: a sangre, de borde a borde de la ventana. Las demás secciones se quedan en su contenedor hasta su rediseño.
  > - Deshaz la adaptación de los cálculos al contenedor: hero.css debe quedar lo más parecido posible al del lab. Lo único que se adapta es la altura de la cabecera del Portfolio (72 px desde 1024 px) en lugar de los 4rem del lab.
  > - Añade al plan, en un apartado de decisiones de diseño, que el rediseño es a ancho completo, y anota como pendiente que la cabecera de 72 px tapa 8 px de las demás secciones.
  >
  > Aprobados: el diff de Hero.test.jsx y C4.
  >
  > Borrados aprobados, en un commit propio después del 11 ("chore: remove unused hero assets"): public/Yop.webp, public/iconotelefono.svg, public/flecha.png y public/fondo.webp. Antes de borrarlos, vuelve a comprobar que no aparecen en ningún fichero del repo (incluidos tests, README y metadatos de index.html).
  >
  > Después, revisor, commit 11, el commit de borrados y el resto del grupo. Al terminar, para con el resumen.

  Hecho:
  - Se deshace la adaptación de L37 (`--hero-vw`/`--hero-vh`). `--site-header-height` vale 4rem, y 4.5rem desde 1024 px. La comparación mecánica con el lab (sin comentarios, `--brand-*` → `--color-*`) solo muestra las reglas que no son del hero, la de la cabecera, el fondo, el color y la fuente de `.hero`, y el `uppercase`.
  - `App.jsx`: se quitan `max-w-7xl` y `pt-16` del contenedor general y de `<main>`, y el pie va en su propio contenedor de 1280 px. `Home.jsx`: `#inicio` sin `scroll-mt-16` y fuera del contenedor; el resto de secciones, dentro de `max-w-7xl mx-auto`. El hero queda bajo la cabecera fija y le deja sitio con su `padding-top`, como en el lab.
  - Rojo nuevo en `src/App.test.jsx`: el hero no tiene ningún antecesor `.max-w-7xl` y las otras cinco secciones y el pie sí. Falló 1 de 2 por aserción; el segundo test fija lo que ya se cumplía.
  - Navegador: el hero empieza en 0, mide todo el ancho y acaba en el borde inferior de la pantalla a 860, 1024, 1280, 1440, 1920 y 2560. El nombre empieza entre 4 y 16 px por debajo de la cabecera. «Sobre mí» y el pie miden 1280 px desde 1440. No hay scroll horizontal.
  - Para la lista visual A6: a más de 1280 px la cabecera es una caja negra de 1280 px sobre un hero a sangre.
- L40 (2026-12-20) Commit 11 `1be498f` (revisor APROBADO: rojo de `App.test.jsx` verificado por mutación, llaves de `hero.css` correctas). Después, `96d6b96` `chore: remove unused hero assets`, con los cuatro borrados aprobados (revisor APROBADO). Ninguno aparece en ningún fichero del repo, incluidos tests, README, metadatos de `index.html`, scripts y CSS; solo se nombran en este plan. `CLAUDE.md` (sin versionar) ya no dice que el fondo del hero sea `fondo.webp`. Comprobaciones: lint 0, typecheck 0, 273 tests (89 + 184), build 0. Para la lista visual A6, además de lo anotado: el nombre con barra de scroll clásica (`100vw`) y la cabecera de 1280 px sobre el hero a sangre. Fin del grupo 8–11.
- L41 (2026-12-20) El usuario aprueba el grupo 8–11. Pide además, literal:
  > Añade al grupo 12–14 un commit pequeño: el «●» antes de «Disponible…» en un span con aria-hidden="true", para que los lectores de pantalla no lo lean. Con su test (el nombre accesible del antetítulo no incluye el «●»).
  >
  > En el grupo 12–14, para y pregúntame antes de borrar los favicons e iconos que queden sin uso (IconoB.webp, favicon-32.png, apple-touch-icon.png…): dame la lista comprobada contra todo el repo.
  >
  > Al terminar el grupo, en el resumen confírmame expresamente: el test de StrictMode, el test con los efectos reales cambiando de idioma y alternando la pausa sin errores de React, la clave portfolio-pause-animations en el script del <head>, y que la precarga de JetBrains Mono apunta a un fichero que existe en dist/.

  Rojo de C5 en `Hero.test.jsx`: hay un `[aria-hidden="true"]` con «●» dentro del antetítulo, y el antetítulo sin sus partes `aria-hidden` dice exactamente «Disponible para incorporación inmediata». Falla 1 de 12 en una aserción (`expected undefined to be defined`), porque hoy el «●» es contenido generado por CSS (`::before`).

- L42 (2026-12-20) C5, verde (rojo: revisor APROBADO). El antetítulo lleva `<span aria-hidden="true">● </span>` delante del texto, dentro del mismo `[data-hero-text]`, así que la entrada lo desvanece con él. Sale `.hero__eyebrow::before` de `hero.css` y la diferencia queda anotada en su comentario de cabecera y en `LAB_ORIGIN.md`. En el CSS de `dist` no queda `eyebrow:before`. Comprobaciones: app 90/90, lint 0, build 0.
- L43 (2026-12-20) C5 hecho (`9041886`, revisor APROBADO). Commit 12, rojo:
  - Sustitutos de jsdom (C1) en `setupBrowserApis.js`, solo para el proyecto `app` (`setupFiles` del proyecto). Vitest concatena los `setupFiles` de la raíz y los del proyecto: con los dos en la lista, `setupTests.js` se ejecutaba dos veces, así que el proyecto solo añade el fichero nuevo. Comprobado con una sonda: en `app` se ejecuta una vez y `matchMedia` existe; en `effects` no existe. Cubren `matchMedia` (nunca coincide), `IntersectionObserver`/`ResizeObserver` (no hacen nada), `document.fonts` (listas al momento), `img.decode` y un contexto 2D que solo mide texto. WebGL sigue sin existir.
  - `src/data/heroCode.ts`: copia idéntica de `demos/hero-intro/code.ts` (md5 en `LAB_ORIGIN.md`, 42 en total).
  - `src/components/heroEffects.ts`, de momento solo con la forma de la API, para que el rojo falle en aserciones: `startHeroEffects(elements, { paused, words })` → `{ setPaused, destroy }`.
  - `heroEffects.test.jsx`, con los cuatro efectos sustituidos por registradores: orden del lab y palabra pausada antes de crear la entrada; opciones (22/50/30 de `trail.ts` y `HERO_CODE`; nombre `trigger: 'manual'`; la entrada sin opciones de tiempo, por la nota de L20); arranque en pausa; `setPaused` sin repetir; `destroy` de entrada, palabra y estela. Falla 4 de 4 por aserción.
  - `Hero.effects.test.jsx`, con `heroEffects` sustituido: piezas, palabras en español y estado de pausa; StrictMode deja exactamente una instancia viva y el desmontaje la destruye; desmontar antes de que carguen no arranca nada; arranque en pausa con la clave guardada; el botón pausa y reanuda; una pausa pulsada antes de la carga se aplica. Falla 6 de 7 por aserción; «no arranca nada» ya pasa y queda como fijación.
  - `Hero.realEffects.test.jsx` (A5): `App` real con sus proveedores bajo StrictMode; marca del script de `<head>` puesta antes; foto dada por cargada; solo el renderer WebGL se sustituye por el `fake-renderer` del lab. Espera al canvas y a que la entrada quite la marca. Alterna EN/ES y la pausa 10 veces y comprueba: ningún `console.error`, una palabra, un canvas, ninguna cobertura del nombre, la marca quitada y las 8 piezas con opacidad 1 o sin opacidad. Falla en la espera del canvas.
- L44 (2026-12-20) Commit 12, verde. Revisión del rojo: CAMBIOS, todos aplicados:
  - (1) Arrancar en pausa y luego `setPaused(false)` reanuda entrada, palabra y estela.
  - (2) La pausa pulsada antes de la carga se prueba con `fireEvent.click` justo después del render, comprobando que todavía no ha arrancado nada.
  - (3) Fuera la aserción vacía con `?? Infinity`.
  - (4) Corregido el comentario de `setupBrowserApis.js`, y fuera `fonts.check`.

  Verde:
  - `heroEffects.ts`: el `start()` de `main.ts` del lab, sin parámetros de URL ni `?debug`.
  - Hook `useHeroEffects` en `Hero.jsx`: `import()` dinámico, indicador `cancelled`, y palabras y pausa leídas de refs al arrancar; un `useEffect([paused])` llama a `setPaused`.
  - Dos hallazgos:
    - (a) Con StrictMode, el segundo `import()`, lanzado mientras el primero sigue pendiente, recibía el módulo real en vez del `vi.mock` (comprobado con una sonda: sin StrictMode se usa el sustituto, con StrictMode no). El módulo se pide una sola vez y se comparte la promesa (`loadHeroEffects`), lo que además evita una segunda petición en el navegador.
    - (b) `block-reveal` mide líneas con `Range.getClientRects`, que jsdom no tiene. Se añade a `setupBrowserApis.js`: cada texto no vacío cuenta como una línea, así que el nombre tiene una cobertura y A5 comprueba que desaparece.
  - Desvío del plan (punto 5): con el `import()` dinámico y `cancelled`, el primer montaje de StrictMode nunca crea efectos, así que el test comprueba una sola instancia viva, no «2 create y 1 destroy». La intención no cambia.
  - El renderer: A5 sustituye solo `ogl-renderer` por el `fake-renderer` del lab (jsdom no tiene WebGL; con el real habría 0 canvas). Hay que decírselo al usuario en el resumen.
  - Mutaciones:
    - Sin `cancelled`: StrictMode en rojo. «No arranca nada» sigue en verde, porque al desmontar `rootRef.current` es `null`.
    - Sin las dos guardas: StrictMode en rojo. «No arranca nada» sigue en verde porque `findHeroElements(null)` lanza y el `catch` lo absorbe.
    - Sin `setPaused` en el efecto de pausa: rojo en «pauses and resumes».
    - `paused` del primer render en vez de la ref: rojo en «applies a pause toggled before the effects load».
  - Comprobaciones:
    - Lint 0 y typecheck 0.
    - Suite completa 3 veces: 36 ficheros, 286 tests.
    - Build: chunk `heroEffects` (146 kB, 51 kB gzip) con gsap y ogl; el `index` no los lleva.
    - Navegador real (`vite preview`, 1280, `?lang=es`): un canvas, la marca no está (hasta el commit 14 no hay script de `<head>`, así que la entrada toma el camino «tarde» y no anima), la palabra rota y se queda quieta con la pausa, y ningún error de la página. Solo hay avisos de rendimiento del WebGL por software del Chromium sin interfaz.
- L45 (2026-12-20) Commit 12, revisión del verde: CAMBIOS, aplicados:
  - (1) El `.catch(() => {})` absorbía también los errores al arrancar los efectos. Ahora `loadHeroEffects().then(start, () => {})` solo silencia un fallo de carga del módulo, y ese fallo vacía la promesa guardada para que otro montaje vuelva a pedirlo. La mutación «sin las dos guardas» ya da rojo (StrictMode, más un rechazo no gestionado que Vitest marca como error).
  - (2) A5 espera a que la entrada termine sola antes del primer clic: primero hay 1 cobertura y luego ninguna, y las 8 piezas quedan con opacidad 1 o sin opacidad. La mutación `immediate: true` da rojo. Que la palabra rote no se puede ver en jsdom: allí nada está nunca en pantalla, así que no empieza. Lo cubre la prueba en el navegador.
  - (3) Corregido el comentario del sustituto de `getClientRects`: todas las cajas de un elemento forman una sola línea.

  Comprobaciones: lint 0, typecheck 0, suite completa 3 veces (36 ficheros, 286 tests, sin errores) y build 0.
  Para el resumen: hasta el commit 13, al cambiar de idioma la palabra sigue rotando las palabras en español (punto 5).
- L46 (2026-12-20) Commit 12 hecho (`294dda9`, revisor APROBADO tras L45). Commit 13, rojo.
  - Ajuste del punto 5, por lo que se vio en el commit 12. `heroIntro` guarda el elemento de la línea (está en `texts` y es `wordLine`), así que la `<p data-word-rotate>` no se vuelve a montar. Solo se vuelve a montar el `<span aria-hidden>` de dentro, con `key={lang}`: React pinta la palabra nueva en nodos nuevos y nunca actualiza texto que `wordRotate` ha reescrito. `heroEffects` gana `setWords(words)`, que destruye la palabra actual y crea otra sobre la misma línea. A la entrada se le pasa un envoltorio estable (`pause`/`resume`/`destroy`) que reenvía a la instancia actual y recuerda si la entrada ya soltó la palabra.
  - `heroEffects.test.jsx`:
    - Cambia una aserción con commit (commit 12): la entrada ya no recibe la instancia de la palabra, sino el envoltorio. Ahora se comprueba que es otro objeto y que reenvía `resume`/`pause`.
    - Nuevo bloque `setWords`:
      - sustituye la palabra en la misma línea, con las palabras nuevas, y la nueva espera hasta que la entrada la suelte;
      - si la entrada ya la había soltado, la nueva rota;
      - con la pausa puesta, la nueva queda quieta y se reanuda al quitarla;
      - pausa, reanudación y destrucción van a la palabra actual y no a la sustituida.
    - Falla 5 de 8, todos por aserción (`setWords` solo tiene la forma).
  - `Hero.effects.test.jsx`:
    - al cambiar de idioma se llama a `setWords` con las palabras en inglés y luego en español, sin arrancar otra vez;
    - la línea es el mismo nodo y la parte visible, un nodo nuevo con «I build interfaces»;
    - hay una sola palabra y la frase para lectores de pantalla está en inglés;
    - fijación: con `?lang=en` arranca con las palabras en inglés y sin `setWords`.
    - Falla 1 de 9 por aserción.
- L47 (2026-12-20) Commit 13. Revisión del rojo: CAMBIOS, aplicados:
  - (1) Test nuevo: el idioma cambia antes de que carguen los efectos (`fireEvent.click` justo después del render y `started` todavía vacío) y arranca con las palabras en inglés, sin `setWords`. Es una fijación: quitar `wordsRef.current = words` lo pone en rojo (y también el de `setWords`); deshecha la mutación, el diff queda vacío.
  - (2) La URL, `<html lang>` y el título se restauran en el `afterEach`.
  - (3) Nota «ajustado en L46» en el punto 5.
  - (5) `setWords` no hace nada después de `destroy()`.
  - Queda anotado (4): si `setWords` llega a mitad de la entrada, la palabra nueva ve el `style` que la entrada ya ha escrito, así que tras su `destroy()` puede quedar `style=""` en la línea. No hace daño.

  Verde:
  - `heroEffects.ts`: la palabra es `let`; un envoltorio estable para la entrada; `released`, que pasa a verdadero cuando la entrada suelta la palabra o el usuario quita la pausa; `setWords` destruye la palabra y crea otra en la misma línea, en pausa salvo que ya estuviera suelta y sin pausa.
  - `Hero.jsx`: `key={lang}` en el `<span aria-hidden>` de la línea, y `useEffect([words])` llama a `setWords`.

  Comprobaciones:
  - Lint 0 y typecheck 0.
  - Suite completa 3 veces: 36 ficheros, 293 tests.
  - Build 0.
  - Navegador real (1280, `?lang=es` y luego «View in English»): rota en español; tras el cambio, rota «end-to-end web products» y «tested APIs». Una palabra, un canvas, la frase para lectores de pantalla en inglés y ningún error.
- L48 (2026-12-20) Commit 13, revisión del verde: CAMBIOS, aplicados. (1) Test nuevo «creates no word and touches none after destroy»: tras `destroy()`, `setWords` no crea ninguna palabra y la anterior sigue con un solo `destroy`. Rojo por mutación (quitar la guarda `destroyed`): falla 1 de 9; deshecha, el fichero vuelve a ser idéntico al verde. (2) El `afterEach` de `Hero.effects.test.jsx` restaura la URL que había antes, no `/`, y el fichero ya no acaba con una línea en blanco de más. `src/components`: 58 tests en verde.
- L49 (2026-12-20) Commit 13 hecho (`383c76c`, revisor APROBADO tras L48). Commit 14, rojo, en `src/indexHtml.test.js`.
  - Script del `<head>`: se busca el `<script>` en línea del `<head>` que contiene el atributo de `mark.ts` y se ejecuta con `new Function` en jsdom, con temporizadores falsos.
    - lee `PAUSE_ANIMATIONS_KEY` (`portfolio-pause-animations`) y pone `HERO_INTRO_PENDING_ATTR`; las dos constantes se importan, no se copian;
    - marca la página y quita la marca a los 2500 ms (a los 2499 sigue puesta);
    - no la pone con la pausa guardada en `'true'`, sí con cualquier otro valor;
    - no la pone con movimiento reducido;
    - si `localStorage` falla, cuenta como sin pausa.
  - Precargas:
    - las cuatro de Ryver Sans del lab (Black, Bold, Regular, Medium, en su orden), con las mismas URL que los `@font-face` de `index.css`, `as="font"`, `crossorigin` y el fichero presente en `public/`;
    - una sola precarga woff2, que es JetBrains Mono latin 400: `/node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-400-normal.woff2`, el mismo fichero que usa el `400.css` de fontsource. Lo he comprobado con un build de prueba (deshecho): Vite reescribe ese `href` al fichero con hash de `dist/assets`, el mismo que usa el CSS, y antepone `/PortFolio/` a las precargas de `/fonts/`. Que el fichero exista en `dist/` se comprueba en el build, al cerrar el commit.
  - Favicons del lab, en su orden: SVG pequeño, `.ico` con `sizes="32x32"` y PNG de 180 px. Los tres existen en `public/`.
  - Resultado: 7 fallan y 4 pasan, todos los fallos por aserción. Dos de los que pasan son fijaciones que hoy pasan sin script (pausa guardada y movimiento reducido); en el verde se comprobarán por mutación.
- L50 (2026-12-20) Commit 14. Revisión del rojo: CAMBIOS (el test usaba rutas absolutas y el punto 7 pide relativas). Corregido siguiendo el punto 7: las precargas y los favicons son relativos (`./fonts/…` y `./node_modules/@fontsource/…woff2`). El test comprueba que cada precarga de Ryver, leída desde la raíz del sitio, es la misma URL que su `@font-face`. Sigue en rojo igual (7 fallan, 4 pasan).

  Verde:
  - `index.html`: el script del lab (clave `portfolio-pause-animations`; el comentario ya no remite al NOTES.md del lab), las cuatro precargas de Ryver Sans, la de JetBrains Mono y los tres favicons del lab en lugar de los anteriores.
  - `public/`: copias byte a byte de `brand/` (`cmp` OK), con sus md5 en LAB_ORIGIN (45 entradas, `md5sum -c` OK).
  - Mutaciones, cada una con su test en rojo (1 de 11) y deshechas con `cmp` OK: quitar la guarda de la pausa, quitar la del movimiento reducido, `=== 'true'` → `!== null`, 2500 → 2600.

  Comprobaciones:
  - `dist/index.html`: la precarga woff2 apunta a `/PortFolio/assets/jetbrains-mono-latin-400-normal-V6pRDFza.woff2`. El fichero existe en `dist/assets` (21168 bytes) y el CSS del índice usa ese mismo nombre.
  - Navegador real, `vite preview` y `vite` (dev), a 1280:
    - la marca está puesta al cargar, se ve la cobertura del nombre y al terminar no quedan ni marca ni coberturas, con un canvas;
    - cada fuente se descarga una sola vez, sin avisos de precarga sin usar y sin errores;
    - con la pausa guardada, la marca no se pone y no hay cobertura;
    - los tres favicons responden 200.
  - Lint 0, typecheck 0 y suite completa 2 veces: 36 ficheros, 303 tests.
  - No se ha borrado nada: IconoB.webp, favicon-32.png y apple-touch-icon.png esperan la aprobación del usuario.
  - LAB_ORIGIN: entrada nueva en «Adapted, not copied» para el `<head>` de `index.html` (sugerencia del revisor del verde, APROBADO).
- L51 (2026-12-20) Commit 14 hecho (`fdce419`, revisor APROBADO). El usuario, al pedirle aprobación para borrar los iconos antiguos:
  > Borrados aprobados, los tres: public/IconoB.webp, public/favicon-32.png y public/apple-touch-icon.png, en el commit "chore: remove unused favicons". Después, el registro del plan y el resumen del grupo 12–14 con las cuatro confirmaciones. Confírmame también que el commit del «●» con aria-hidden está hecho: no aparece en tu lista.

  - El commit del «●» es `9041886` (`fix(hero): hide the eyebrow dot from screen readers`).
  - Borrado: `git rm` de los tres. Antes, un grep en todo el repo (fuera de `docs/plans`) no encontró ninguna referencia, ni tampoco en `CLAUDE.md`. Después: build 0, ninguno de los tres en `dist/`, y suite completa con 36 ficheros y 303 tests.
  - Revisión: borrado APROBADO (`3364e46`). Registro: CAMBIOS, aplicados: el punto 5 dice ahora que la prueba de StrictMode se ajustó en L44, y el punto 7 dice que `favicon-32.png` se borró en L51.
- L52 (2026-12-20) El usuario, al aprobar el grupo 12–14:
  > Grupo 12–14 aprobado, salvo una cosa: en el commit 13 cambiaste una aserción de un test con commit. Eso es ESCALAR (CLAUDE.md y revisor.md), aunque el test fuera del commit 12: decido yo. Enséñame el diff de esa aserción, el motivo, y confírmame que el test sigue comprobando lo mismo o algo más estricto. Y añade al registro del plan que el revisor no lo escaló, para tenerlo presente.
  >
  > Desactiva la revisión automática de gentle-ai en este clon: gentle-ai review mode disable --scope clone. El flujo con el revisor sigue igual.
  >
  > Después, sigue con el grupo 15–16: dame los comandos de instalación de Playwright (versión exacta 1.65.1, como en el lab) y para hasta que los ejecute.

  - Para tenerlo presente: el revisor no escaló el cambio de una aserción con commit (`heroEffects.test.jsx`, commit 13, `wordRotate: word.instance` → `wordRotate: entry.options.wordRotate`). Lo aceptó con CAMBIOS (pidió que el mensaje del commit lo dijera), cuando debía ser ESCALAR. Toda aserción con commit que cambie se escala al usuario, venga del commit que venga.
  - El usuario decide sobre esa aserción; queda pendiente de su respuesta.
  - Revisión automática de gentle-ai desactivada en este clon (`gentle-ai review mode disable --scope clone`; estado: off, decidido por clone_local). Antes, su arranque se había parado sin crear nada (`lens_context_budget_exceeded`: la rama entera no cabía).
  - Playwright: el lab tiene `@playwright/test` 1.65.1 instalado.
- L53 (2026-12-20) El usuario, tras la instalación:
  > Instalación hecha.
  >
  > Cambio de aserción aceptado con tus dos refuerzos (stand.destroy() llega a word.instance.destroy, y wordRotate como objectContaining con pause, resume y destroy), en un commit test(hero) antes del 15. Antes, comprueba una cosa: al desmontar el hero, ¿la palabra puede destruirse dos veces (por el intermediario de la entrada y por su propio useEffect del idioma)? Confirma que el destroy() de word-rotate es idempotente o que solo uno de los dos la destruye, y que un test lo cubre.
  >
  > La entrada L52 del registro va en el siguiente commit de docs. Después sigue con el grupo 15–16 y para al terminar con la lista de revisión visual.

  - Comprobado en el código:
    - `Hero.jsx` no tiene un efecto propio que destruya la palabra: `useEffect([words])` solo llama a `setWords`, que destruye la palabra anterior antes de crear la nueva (una vez por instancia).
    - La entrada real no destruye nunca la palabra: `hero-intro.ts` solo llama a `wordRotate.resume()` (178, 197), y su `destroy()` destruye el nombre.
    - Al desmontar, la destruye solo `heroEffects.destroy()`.
    - El `destroy()` de word-rotate es idempotente (`if (destroyed) return`, `word-rotate.ts:200`), pero ningún test del lab lo cubre: queda como posible pendiente del lab, junto a P1 y P2, y no se toca desde aquí.
    - Ningún test cubría que la entrada destruyera su intermediario.
  - Refuerzos aceptados, en `heroEffects.test.jsx`:
    - `wordRotate: expect.objectContaining({ pause, resume, destroy })`;
    - `stand.destroy()` llega a `word.instance.destroy`.
    - Mutaciones: con el `destroy` del intermediario vacío, el test de opciones falla (1 de 10); sin `destroy` (fallo también de typecheck), fallan el de opciones y el nuevo (2 de 10). Deshechas, `cmp` OK.
  - Rojo nuevo, «destroys the word once, even when the entry has destroyed its stand-in»: la entrada destruye su intermediario y después `effects.destroy()`; la palabra debe destruirse una sola vez. Hoy se destruye 2 veces (1 de 10, por aserción).
  - Verde previsto: un `destroyWord()` en `heroEffects` con un indicador por instancia (se reinicia en `setWords`), usado por el intermediario, `setWords` y `destroy`.
  - Commits previstos: `test(hero): pin the word stand-in's interface` (los dos refuerzos) y `fix(hero): destroy the word once` (la guarda con su test).
- L54 (2026-12-20) Revisión del rojo de L53: APROBADO.
  - Hecho el commit de los refuerzos, `6dda790 test(hero): pin the word stand-in's interface`. Solo entraron los dos refuerzos: el test nuevo se quedó fuera del stage.
  - Verde: `destroyWord()` en `heroEffects`, con el indicador `wordDestroyed`, que se reinicia al crear la palabra nueva en `setWords`. Lo usan el intermediario, `setWords` y `destroy`; ya no queda ninguna otra llamada a `word.destroy()`.
  - Alternativa descartada: fiarse de que el `destroy()` de word-rotate es idempotente. Lo es, pero ningún test del lab lo cubre, y el intermediario abre un segundo camino legal para destruir la palabra. Con la guarda, `heroEffects` garantiza por sí mismo que solo uno de los caminos la destruye.
  - Mutación: sin el reinicio en `setWords`, falla «pauses, resumes and destroys the current word». Deshecha, `cmp` OK.
  - Comprobaciones: lint 0, typecheck 0 y suite completa en verde (36 ficheros, 304 tests).
  - `package.json` y `package-lock.json` (Playwright) no entran en este commit.
- L55 (2026-12-21) Commit de la guarda hecho (`bba26f1 fix(hero): destroy the word once`, revisor APROBADO). Commit 15, el humo e2e.
  - Instalación hecha por el usuario: `@playwright/test` 1.65.1 exacta en `package.json` y `package-lock.json`.
  - Ficheros:
    - `playwright.config.js`: como el del lab, con un solo proyecto Chromium a 1280×800 (las anchuras de la cabecera se fijan en cada test). `webServer` hace build y `vite preview` en el 4173, comprueba `/PortFolio/` y nunca reutiliza un servidor.
    - `e2e/hero.spec.js`.
    - Script `test:e2e`.
    - `.gitignore`: `test-results/` y `playwright-report/`.
  - Rojo: con la prueba escrita, Vitest la cogía en el proyecto `app` («Playwright Test did not expect test.beforeEach() to be called here»: 1 fichero falla, 36 pasan). Verde: `e2e/**` excluido del proyecto `app`. Suite: 36 ficheros, 304 tests.
  - Tests (10, todos en verde, 8 s), sin ningún error de consola en ninguno (`afterEach`):
    - la entrada se ve y termina: la marca estuvo puesta (lo registra un `MutationObserver` instalado antes de que cargue la página), aparece la cobertura del nombre, y después no quedan marca ni coberturas; hay 1 canvas y 1 palabra;
    - la pausa se guarda (`aria-pressed`, `localStorage` a `'true'`) y la siguiente visita arranca pausada: sin marca, sin coberturas y con el canvas;
    - al cambiar a inglés, la frase para lectores de pantalla está en inglés y la palabra llega a «end-to-end», que no está en la lista española;
    - ningún control de la cabecera se sale de la pantalla, sin scroll horizontal, a 375, 1024 y 1280 px, en ES y en EN (L33);
    - a 375 px, el botón de la cabecera se llama «Pausar animaciones» (L34).
  - Un fallo del propio test, corregido: el script de inicio observaba `<html>` antes de que existiera, y ahora observa `document`.
  - Mutaciones (cada una en rojo, restaurada con `cmp`):
    - sin la guarda de la pausa en el script del `<head>`: falla el test de la pausa;
    - sin `setWords` en `Hero.jsx`: falla el del idioma;
    - el texto del botón visible en todos los tamaños: fallan 3 de las 6 de la cabecera;
    - `immediate: true` en `heroEffects`: falla el de la entrada.
  - CI: `ci.yml` no se toca. Cambiar el CI es una decisión de entrega que el usuario no ha aprobado expresamente. El punto 2 dio el coste (`npx playwright install --with-deps chromium`, 1-2 min más). Queda como pregunta al final del grupo.
  - Lint 0 y typecheck 0.
- L56 (2026-12-21) Revisión del commit 15: APROBADO, con tres notas que no bloquean:
  - el título del test de la pausa prometía «no entry», pero lo que de verdad se comprueba es que no hay marca: título cambiado;
  - el comentario del `MutationObserver` estaba en mal sitio: movido;
  - si alguna vez falla la comprobación de la cobertura del nombre por muestreo, registrarla con el mismo observador que la marca.

  Fallo mío al hacer el commit: al cambiar el título metí un apóstrofo dentro de una cadena con comillas simples, y el commit se hizo aunque lint había fallado (no encadené las comprobaciones con el commit). El commit `7f8b390` no compila: lint falla y Playwright no encuentra tests. Arreglado en `e7a49db fix(e2e): quote the pause test title`, comprobado antes del commit: lint 0, e2e 10 de 10, suite con 36 ficheros y 304 tests. A partir de ahora, el commit solo se hace si las comprobaciones han pasado (`set -e`). Queda pendiente del usuario si se juntan los dos commits (reescribir historia local).
- L57 (2026-12-21) Commit 16, docs:
  - `README.md`: hero animado y botón de pausa (sustituyen al «tech stack visual» que quitó D1); GSAP, OGL y Playwright en el stack; Vite 8 y TypeScript (antes decía Vite 6, que ya era incorrecto); comandos `typecheck` y `test:e2e`; el CI ya ejecuta también la comprobación de tipos; estructura con `effects/`, `lib/`, `e2e/` y `projects.ts`.
  - `CLAUDE.md` (no versionado): `test:e2e`; el `@theme` y la regla de nombres `--color-*` / `--text-*`; el icono de marca en línea y los favicons; los dos proyectos de Vitest y `e2e/`; sección Motion nueva; quitada la referencia a las filas de iconos del hero.
  - Lista de revisión visual (A6), en su propio apartado del plan.
  - Revisión: CAMBIOS (5, de documentación), aplicados. README: `motion/` en el árbol. CLAUDE.md: `heroCode.ts` en Data y en Motion como copia del lab, y Key Notes ya no limita TypeScript a datos e i18n. A6: con movimiento reducido tampoco hay estela, y el punto del `100vw` se refiere al tamaño del nombre y a algunos anchos, no al hero entero.
- L58 (2026-12-21) El usuario, al cerrar el grupo 15–16:
  > Sí: añade el humo e2e al CI (paso con npx playwright install --with-deps chromium, build y los 10 tests), en un commit propio. No juntes 7f8b390 y e7a49db: se quedan como están.
  >
  > Añade a la sección "Review workflow" de CLAUDE.md: el revisor ejecuta él mismo lint, typecheck y la suite sobre el contenido exacto del commit (lo preparado con git add), sin fiarse de la salida que recibe; si alguna falla, el veredicto es CAMBIOS. Anota en el registro del plan que el revisor aprobó 7f8b390 con el lint en rojo.
  >
  > Después para: voy a hacer la revisión visual.

  - Anotación pedida por el usuario: el revisor aprobó `7f8b390` con el lint en rojo.
  - Versión del agente (no verificable desde el repo, que solo muestra que entre `7f8b390` y `e7a49db` cambia una línea): el revisor dio APROBADO con lint 0 y 10 de 10 en e2e, pero sobre el árbol de antes de mi último cambio. Después, al aplicar sus notas (el título del test de la pausa), metí el apóstrofo y hice el commit sin volver a pasar por el revisor y sin que pasara lint. Así que el revisor no vio el contenido exacto del commit: aprobó algo distinto de lo que entró (`git diff 7f8b390 e7a49db`: 1 línea). Para tenerlo presente:
    - el revisor revisa el contenido exacto que va al commit, como pide la regla nueva;
    - cualquier cambio después de un APROBADO, aunque sea una nota que no bloquea, vuelve a pasar por el revisor;
    - el commit solo se hace si las comprobaciones pasan.
  - `7f8b390` y `e7a49db` se quedan como están.
  - CLAUDE.md, «Review workflow»: antes de un commit, el revisor ejecuta él mismo lint, typecheck y la suite sobre lo preparado con `git add`, sin fiarse de la salida que recibe; si algo falla, CAMBIOS.
  - CI: después de Build, un paso «Install Playwright Chromium» (`npx playwright install --with-deps chromium`) y otro «E2E smoke» (`npm run test:e2e`, que construye otra vez y sirve `/PortFolio/`). En local, con `CI=true`, pasan 10 de 10. En GitHub Actions no se ha ejecutado: no hay push.
  - Revisión del commit del CI (el revisor ejecutó lint, typecheck, la suite y el e2e sobre lo preparado con `git add`): CAMBIOS. El README decía que el CI ejecuta lint, tipos, tests y build; ahora añade la prueba de humo e2e, en el mismo commit. También en CLAUDE.md, que no está versionado.
  - Revisión de nuevo, sobre lo preparado (lint 0, typecheck 0, suite con 36 ficheros y 304 tests, e2e con CI=true 10 de 10): APROBADO. Commit `1c85db8 ci: run the e2e smoke test`. Esta entrada va en el siguiente commit de docs.
- L59 (2026-12-22) El usuario, tras la revisión visual:
  > Revisión visual del hero: bien, salvo la cabecera, que sigue siendo la antigua. La cambiamos ya por la diseñada:
  > - A ancho completo, transparente, encima del hero y con los márgenes de la cabecera del lab. No es fija: se va con el scroll, como en el lab.
  > - Marca (icono + BEM_DEV) · Trabajo · Trayectoria · Contacto · Pausar animaciones · ES/EN. Sin «HABLEMOS».
  > - Destinos provisionales: Trabajo → #proyectos, Trayectoria → #experiencia, Contacto → #contacto. Inglés: propón los textos y los reviso.
  > - Móvil: el botón de pausa (solo icono) y el idioma siempre visibles, fuera del menú; los tres enlaces, en el menú.
  > - Al dejar de ser fija, revisa la altura del hero (la cabecera va encima de él, como en el lab) y quita el margen de salto de las anclas: resuelve P3.
  > - Revisa C3: desde qué ancho cabe el texto del botón de pausa.
  > - Anota en el plan como decisión: cada capítulo lleva su propia navegación, y la barra del capítulo Trabajo incluirá también «Pausar animaciones» con la misma preferencia guardada.
  >
  > Antes de escribir código, dame el plan: el menú móvil abierto sobre el hero y su accesibilidad, qué pasa sin JavaScript, los commits y el diff de las aserciones de Header.test.jsx y del humo e2e que tendrían que cambiar (las decido yo). Añade las decisiones al plan, junto con L58. Para ahí.

  - Decisiones: DD2 y DD3. Sin código todavía: plan entregado, a la espera del usuario.
  - Medido con un prototipo de la cabecera sobre el build actual, en Chromium y con las fuentes reales (el prototipo no está en el repo):
    - C3: la barra completa, con el texto del botón de pausa, cabe desde 722 px en español y 665 px en inglés. Con una barra de desplazamiento de 17 px harían falta 739 px, así que cabe en `md` (768 px). **Medida errónea, corregida en L61.**
    - Barra móvil: con un hueco de 1rem cabe desde 328 px; con 0.5rem, desde 320 px, justos. **Medida errónea, corregida en L61.**
    - Hero: ya mide `100svh` en escritorio con la cabecera encima (800 px a 1280×800). Solo cambia `--site-header-height`, de 4.5rem a 4rem desde 1024 px.
    - Anclas sin margen de salto: la sección queda en 0 px y su título entre 68 y 96 px del borde superior (hoy, entre 76 y 160 px), a 375, 1280 y 1440 px.
    - Sin JavaScript, la página sale en blanco (corregido en A6).
  - Propuestas pendientes de aprobar: C3 desde 768 px, con el menú por debajo de ese mismo ancho; textos en inglés «Work», «Background» y «Contact»; nombre del botón del menú «Menú» / «Menu» en lugar de «Toggle menu»; un `<noscript>`; y el diff de las aserciones.
- L60 (2026-12-22) El usuario aprueba el plan de la cabecera:
  > Plan de la cabecera aprobado, incluido el diff de aserciones de Header.test.jsx y los anchos del e2e.
  >
  > Decisiones:
  > - «Background» para Trayectoria. El <noscript>: sí.
  > - Los tres enlaces en JetBrains Mono, sin mayúsculas forzadas, con el mismo tamaño que el botón de pausa. Si los 722/665 px se midieron con otra letra, vuelve a medir y dime si 768 sigue valiendo.
  >
  > Ajustes:
  > 1. Parte el commit 2 en dos: primero «fix(header): accessible mobile menu» sobre la cabecera actual (nombre Menú/Menu, aria-expanded, aria-controls, hidden, Escape con vuelta del foco); después la barra nueva.
  > 2. El menú se cierra también al tocar fuera, cuando el foco sale del botón y del panel, y al pasar de 768 px. Con sus tests.
  > 3. e2e: a 320, 375, 768, 1024 y 1280 px, los controles visibles de la cabecera no se solapan entre sí, y cada uno (también ES y EN) mide al menos 24×24 px.
  > 4. Un test de que siguen existiendo los seis ids de sección (inicio, sobre-mi, competencias, experiencia, proyectos, contacto).
  > 5. Actualiza lo que quede desfasado: el comentario de App.jsx («under the fixed header»), los de hero.css y LAB_ORIGIN.md sobre los 72 px, y las claves de nav en ui.jsx que ya no use nadie.
  >
  > Sigue con el flujo del revisor. Para si hay que cambiar alguna aserción que no esté en el diff aprobado y al terminar, con capturas a 375, 768, 1280 y 2560 px y del menú abierto. Sin push.

  - Los 722/665 px se midieron con JetBrains Mono a 0.8125rem, sin mayúsculas, que es el estilo del botón de pausa del lab (`.site-header__pause`); el del Portfolio mide hoy 0.75rem, en Ryver Sans negrita, y pasa a ese estilo en el commit 3. Así que 768 sigue valiendo (con el ajuste de L61: la medida de 722/665 px era errónea). Se repite la medida sobre la cabecera real.
  - Aserciones aprobadas para `Header.test.jsx` (las únicas existentes que cambian): enlaces «Trabajo» → `#proyectos`, «Trayectoria» → `#experiencia` y «Contacto» → `#contacto`, y en inglés «Work», «Background» y «Contact», en lugar de SOBRE MÍ, ABOUT, SKILLS y LET'S TALK; un selector de idioma y un botón de pausa en lugar de dos (`toHaveLength(1)`, y el índice `[1]` pasa a `[0]`); «Menú» en lugar de «Toggle menu». En `e2e/hero.spec.js`, los anchos pasan de 375, 1024 y 1280 a 320, 375, 768, 1024 y 1280.
  - Menú abierto: desplegable, no diálogo (sin trampa de foco ni bloqueo del scroll); panel opaco (`--color-bg`) debajo de la barra y por encima del hero.
  - Commits:
    1. `docs: record the header decisions` (L58–L60, DD2, DD3)
    2. `fix(header): accessible mobile menu` (cabecera actual: nombre, `aria-expanded`, `aria-controls`, `hidden`, Escape, toque fuera y salida del foco)
    3. `feat(header): full-width header over the hero` (barra, enlaces, botón de pausa con el estilo del lab, C3, hero a 4rem, cierre del menú al pasar de 768 px, claves de `nav` sin uso, comentarios y `LAB_ORIGIN.md`; e2e: los cinco anchos, sin solapes y 24×24 px como mínimo, también ES y EN)
    4. `fix(layout): drop the anchor scroll margins` (P3, con el test de los seis ids)
    5. `feat(html): add a noscript fallback` (en español, como `index.html`: nombre, puesto, aviso de que hace falta JavaScript y enlaces al CV, GitHub y LinkedIn; y corregir el comentario de `index.html` que dice que sin JavaScript se ve todo)
    6. `docs: close the header redesign` (registro y lista A6 al día: alturas de la cabecera, C3, caja de 1280 px y P3)
  - El cierre al pasar de 768 px va en el commit 3 y no en el 2: en la cabecera actual el menú se usa hasta 1024 px.
  - Revisión del commit 1: CAMBIOS (2), aplicados: el tamaño del botón de pausa era el del lab, no el del Portfolio, y el ajuste 3 no estaba asignado a ningún commit. También se asignan A6 y el texto del `<noscript>`.
- L61 (2026-12-22) Commits de la cabecera, 1 a 3:
  - Commit 1: `d1caf33`. Commit 2: `3d628cb` (rojo y verde APROBADOS; 11 mutaciones, todas en rojo).
  - Commit 3, rojo: CAMBIOS (4), aplicados: esperar a que el menú se cierre a 768 px antes de volver a 375, y comprobar el panel opaco, los márgenes del lab y la letra de los enlaces. Después, APROBADO.
  - Decisiones que no estaban en el plan, con su alternativa:
    - Escape se escucha en `document` y no en el botón y el panel: Safari no da el foco a un botón al pulsarlo.
    - La salida del foco se detecta con `focusin` y no con `focusout`: cambiar de ventana o pasar a la interfaz del navegador no cierra el menú.
    - El corte de 768 px se escribe `48rem`, en el CSS y en el hook, y no `768px`: la barra se mide en rem, y con una letra mayor en el navegador el corte crece con ella.
    - Los dos `<nav>` (barra y menú) se llaman «Principal» / «Main» (textos nuevos, por revisar por el usuario); solo uno está visible cada vez.
    - Los enlaces tienen también el grosor del botón de pausa (400), como el botón del lab.
    - Botones de 2rem de alto (el del lab mide unos 31 px) y de 2.5rem en móvil.
  - Corrección de la medida de L59: el prototipo no contaba el margen derecho. Con la cabecera real, la barra completa necesita unos 759 px en español, y con una barra de desplazamiento clásica (17 px) no cabía a 768 px sin comerse el margen; a 320 px, el botón del menú invadía el margen derecho. Arreglo:
    - el hueco entre enlaces es `clamp(1.25rem, 2.5vw, 2rem)`: 20 px a 768 px y 32 px desde 1280 px. La barra cabe desde unos 735 px y el corte de 768 px se mantiene. Alternativa descartada: subir el corte a 800 px.
    - el hueco entre las partes es el 1rem del lab en todos los anchos (el 0.5rem que se pensaba para móvil no hace falta);
    - por debajo de 360 px, huecos de 0.25rem y botones ES/EN de 28 px de ancho.
    - e2e nuevo: márgenes laterales y huecos de la barra en los cinco anchos, con sitio para la barra de desplazamiento (rojo APROBADO).
  - Medido en la cabecera real, de 320 a 1300 px, de uno en uno, en ES y EN: el margen derecho es el del lab en todos los anchos.
  - Commit 3, verde: 18 mutaciones de estilo y comportamiento en el navegador, todas en rojo salvo la del hueco de 1rem en móvil, que mostró que el 0.5rem sobraba.
- L62 (2026-12-22) Commits de la cabecera, 3 a 6:
  - Commit 3: `7a7ee2f`, APROBADO. Commit 4: `06a8e27 fix(layout): drop the anchor scroll margins`, con el test de los seis ids; rojo: CAMBIOS (1), aplicado: `Math.round(-0.3)` da `-0`, que el test distinguía de `0`. Verde APROBADO.
  - Commit 5: `29fdbb4 feat(html): add a noscript fallback`, APROBADO. Texto, por revisar por el usuario: «Borja Escolano Martín / Desarrollador Full-Stack · Datos e IA aplicada / Esta web necesita JavaScript para mostrarse completa. Sin él, puedes ver esto:» y los enlaces «Descargar CV», «GitHub» y «LinkedIn». Tres mutaciones, todas en rojo.
  - Consecuencia de DD2, hasta que cada capítulo lleve su navegación (DD3): fuera del principio de la página no hay menú ni botón de pausa a la vista, y «Sobre mí» y «Competencias» no tienen enlace en la cabecera; sus anclas siguen funcionando.
  - En este WSL, las conexiones a un puerto local cerrado se quedan colgadas unos 2 minutos, y Playwright hace una al arrancar: `npm run test:e2e` tarda eso de más. No es del proyecto; las pasadas se hicieron contra un `vite preview` ya levantado.
  - `CLAUDE.md` (no versionado): la navegación de la cabecera, el selector de idioma, `useMobileMenu` y el `<noscript>`.
  - Commit 6, este registro: CAMBIOS (2, de texto), aplicados: la línea «Sin JavaScript» de A6 y los hashes.
