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

## Cambios de alcance sobre el plan aprobado

- C1. Los sustitutos de `matchMedia`, `IntersectionObserver` y `ResizeObserver` para jsdom pasan del commit 2 al commit 12. Motivo: ningún efecto se monta hasta el commit 12, así que antes no hay nada que los use ni un rojo posible; los tests copiados del lab ya hacen sus propios stubs con `vi.stubGlobal`; y un stub global en `setupTests.js` llegaría también al proyecto `effects` y cambiaría el entorno de las copias. Aprobado por el revisor (L7) y por el usuario al aprobar el grupo 1–3.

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
- StrictMode (solo en desarrollo): montar, destruir y volver a montar. El primer `destroy()` adelanta los fundidos a su final y quita la marca; el segundo montaje crea instancias nuevas sobre un DOM limpio, porque `destroy` quita canvas, coberturas y listeners. Prueba: renderizar `<StrictMode><Hero/></StrictMode>` con los efectos simulados (`vi.mock`) y comprobar 2 `create` y 1 `destroy` por efecto, una sola instancia viva y que la marca ya no está. Otro test, con los efectos reales en jsdom (con `matchMedia` simulado), comprueba que tras el doble montaje queda exactamente un `<canvas>` o ninguno.
- Idioma: `wordRotate` vive en su propio `useEffect([lang])`, y la línea lleva `key={lang}` para que React cree un nodo nuevo y la limpieza destruya el viejo sin pelearse con React por el texto. Como `heroIntro` guarda la instancia de la palabra que recibe, le paso un envoltorio estable (`pause`/`resume`/`destroy`) que reenvía a la instancia actual y recuerda si la entrada ya hizo `resume()`. La palabra nueva nace en pausa y se reanuda solo si la entrada ya la soltó y no hay pausa global.
- «Pausar animaciones»: un `PauseAnimationsProvider` en `main.jsx` con `{ paused, toggle }`, que lee y escribe `localStorage['portfolio-pause-animations']` (`"true"`/`"false"`, con `try/catch` como en el lab). El botón va en `Header`, con `aria-pressed`; el hook del Hero, en un `useEffect([paused])`, llama a `pause()`/`resume()` en la entrada, la palabra y la estela. El script de `<head>` lee la misma clave: un test lee `index.html` y comprueba que contiene la clave y `HERO_INTRO_PENDING_ATTR`, el sustituto del e2e del lab.

## 6. Estilos

- Recomendación: portar `hero.css` (448 líneas) como `src/components/hero.css`, importado desde `Hero.jsx`, con las clases BEM del lab (`.hero__*`, `.site-header__*`), sin traducirlo a utilidades de Tailwind. Así sigue siendo diffable con el lab y conserva los `clamp()`/`calc()` de la maqueta revisada a ojo. Los colores `--brand-*` pasan a un `@theme` de `index.css` (`--color-base: #0b0d09`, `--color-accent: #a3e635`…) y `hero.css` usa esas variables. Los `@font-face` de Ryver Sans existentes se quedan; se añaden las caras de reserva de JetBrains Mono y `@import '@fontsource/jetbrains-mono/400.css'`.
- Alternativa: reescribirlo todo en utilidades de Tailwind. Más idiomático, pero se pierde el diff con el lab y se vuelve a abrir la revisión visual.

## 7. Rutas bajo /PortFolio/

- Comprobado en `dist/`: Vite reescribe `url('/fonts/…')` de `index.css` a `/PortFolio/fonts/…`, así que las fuentes de `public/` siguen funcionando.
- Foto: `src={`${import.meta.env.BASE_URL}borja.webp`}`, como el resto de imágenes. Es del mismo origen, así que la textura WebGL no necesita CORS.
- Precargas y favicons en `index.html` con rutas relativas (`./fonts/RyverSans Black.ttf`, `./bem-dev.ico`), como ya hace con `./favicon-32.png`. La precarga de JetBrains Mono apunta a `./node_modules/@fontsource/...woff2` para que Vite le dé el mismo hash que al CSS (como en el lab); se verifica en `dist/`.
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
