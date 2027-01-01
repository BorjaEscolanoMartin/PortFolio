# Code copied from lab-efectos

The files listed below are byte-for-byte copies from the lab repository
(`~/proyectos/lab-efectos`, branch `main`) at commit `dda01d0`.

**Do not edit them here.** Change them in the lab, then copy them again and
update this list (path and md5). `md5sum -c` from the repository root checks
that nothing drifted:

```bash
awk '/^[0-9a-f]{32}  (src|public)\//' src/effects/LAB_ORIGIN.md | md5sum -c
```

## Portfolio-owned files (not from the lab)

These live next to the copies but belong to the Portfolio. A re-copy that
replaces a folder wholesale (delete and copy) must keep them:

- `src/effects/LAB_ORIGIN.md` — this file.
- `src/effects/vitest-project.test.ts` — pins the Vitest `effects` project.

## Test environment

The copied tests run in the Vitest project `effects` (`vitest.config.js`):
jsdom and `restoreMocks: true`, as in the lab. Unlike the lab, the project
also inherits `setupTests.js` (jest-dom matchers and Testing Library
`cleanup`), which installs no globals.

Six helpers have no unit tests in the lab (`effect`, `prefers-reduced-motion`,
`fonts-ready`, `is-in-viewport`, `layout-rect`, `measure-lines`); they are covered indirectly
by the effect tests.

## Adapted, not copied

- `src/components/hero.css` adapts `demos/hero-intro/hero.css`. Differences: only the
  hero rules (no `body`, `*`, `a` or `.visually-hidden` rules, as the Portfolio uses
  Tailwind's `sr-only`; the `.site-header` rules are in `header.css`); colours and fonts from
  the `@theme` in `src/index.css` instead of the lab's `--brand-*` variables; Ryver Sans
  keeps the Portfolio's own `@font-face` rules; `.hero` sets the background, text colour
  and font the lab sets on `body`; `.hero__button` adds `text-transform: uppercase`; no
  `.hero__eyebrow::before` rule: the dot is an `aria-hidden` span in `Hero.jsx`.
  `--site-header-height` is the lab's 4rem. The hero is full width, as in the lab (no
  `max-w-7xl`).
- `src/components/header.css` and `Header.jsx` adapt the demo's `.site-header`: same
  position over the hero, height, side margins, brand and pause button style. Added in the
  Portfolio: the three links, the language switch, an icon in the pause button (alone below
  768 px) and the mobile menu. The buttons are 2rem tall, and 2.5rem below 768 px; under
  360 px the gaps are 0.25rem and the ES/EN buttons narrower, so the bar fits at 320 px.
  The mark is drawn by `BrandMark.jsx`, which the work chapter's bar also uses.
- `src/components/Hero.jsx` follows the markup of `demos/hero-intro/index.html`, with the
  texts from `src/i18n/ui.jsx`.
- `src/components/work/` adapts the `demos/scroll-tour/` demo, block by block (plan
  `docs/plans/rediseno-trabajo.md`). `WorkChapter.jsx`, `ChapterBar.jsx`, `Constellation.jsx`
  and `ProjectStop.jsx` follow the markup of its `index.html`, drawn from `src/data` in both languages. Differences: the project ids are
  the slugs of `projects.ts` and the id of YOLO is `ultralytics`; the technologies of a project
  follow the order of `projects.ts`; the captures of the lab window have an `alt`, as they are links
  with no other name; the captures load lazily; the panels have up to three buttons (case, demo and
  code); under each window there is a log with its technologies.
- `src/components/work/workEffects.ts` adapts the demo's `main.ts`. Differences: no URL parameters
  nor debug hooks; the pause comes from the page; a change of language makes the constellation again,
  without repeating an entry already seen; the captures are prepared when the page first moves, or after
  3 s; with the focus already in a panel, the page goes to its stop; the constellation goes down to
  0.03 behind an open project. `openProject.ts`, with `typedLine.ts` (the line that is typed),
  `buildLog.ts` (the log under the window) and `stopTrail.ts` (the code trail over a compiled capture,
  one at a time), are the Portfolio's own, after its approved design (plan U17 to U22). So are
  `ChapterBar.jsx` and `chapterBar.ts`, the bar over the chapter with its projects as a small
  constellation: it takes the place of the demo's bar below and of its side rail.
- `src/components/work/cardCaptures.ts` adapts `demos/scroll-tour/card-captures.ts`: the captures already
  compiled are kept in a `WeakSet`.
- `src/components/work/stopWindow.ts`, with its test, adapts `demos/scroll-tour/stop-window.ts`: the
  window and its captures are made apart. `tourRoom.js` (the room of the journey until its effect
  arrives) and `pageMoves.js` (links that cross the chapter go at once; in the journey, the
  effect follows the ones of the chapter's bar, which have `data-tour-leave`) are the Portfolio's own.
- `src/components/work/caseView.ts` adapts `demos/flip-window/case-view.ts`, and `scrollLock.ts` is
  `demos/flip-window/scroll-lock.ts` with another path. Differences: the URL opens and closes the case
  (`useCaseRoute.js`), so Escape, the focus and the scroll of the page are in `CaseDialog.jsx`, which also
  works without the animation. `caseWindow.js` adapts what `demos/scroll-tour/chapter-cases.ts` does to
  choose the window that a case comes out of. `case.css` takes the dialog's rules from
  `demos/scroll-tour/chapter.css`; the look of what is in it is the Portfolio's own.
- `src/components/work/work.css` adapts `demos/constellation/constellation.css` and
  `demos/scroll-tour/chapter.css`. Differences: every rule hangs from `.work`; no `body` or `:root`
  rules; colours and fonts from the `@theme`; no background or border on `.constellation`, as in the
  chapter's demo; its `max-width` counts the padding (Tailwind's `border-box`); the title is
  only for screen readers (in the lab, it is in view);
  `color-scheme` is set on `.work`; the text of the second tap comes from `data-tap-hint`.
  Its look is the one approved for the Portfolio, not the lab's (plan U12; the open project and the
  miniatures, U17 to U22). In the stack: names in
  JetBrains Mono and area titles in the accent; the main stack in Ryver Sans Bold, larger, also during a
  selection (plan U17, block 2c); dots that grow with the projects that use a technology
  (`data-uses`), from their centre; on desktop, rows, letters and gaps that go with the room under the
  chapter's bar, also out of the journey, and a smaller sway below 1024 px, where the titles keep the room
  of two lines.
  In the windows, on desktop: the frame is only the miniature's, which has the lab's journey shape and
  no address; the label is out of it, in Ryver Sans Bold, with the number (or its ✓) dark on the
  accent; larger dots in the bar, and the four captures of the lab fill their cells.
  The word behind is in Ryver Sans Black, without its "_", centred and cut by the bottom edge, also
  out of the journey; both languages have the same letter size.
  In the journey, the scene is as wide as the screen, for the word.
  One after another, the chapter's bar is only seen while the keyboard is in it (plan U16).
- The `<head>` of `index.html` takes the mark script, the preloads and the favicons of
  `demos/hero-intro/index.html`. Differences: the storage key is `portfolio-pause-animations`
  (`PAUSE_ANIMATIONS_KEY`) and the `catch` comment is the Portfolio's; the Ryver Sans files keep
  the Portfolio's names (`/fonts/RyverSans Black.ttf`…); the fontsource path is
  `./node_modules/…` from the project root; the favicons are at the root of `public/`, not in
  `brand/`.

## Copied files (md5)

`public/borja.webp` comes from `demos/code-trail/borja.webp`. `src/data/heroCode.ts` is
`demos/hero-intro/code.ts`, renamed, and `src/data/projectCode.ts` is `demos/compile/texts.ts`,
renamed. The three favicons in `public/` come from
`demos/hero-intro/brand/`.

```
c52e4c2ccd347df80abce41e34f38d31  src/effects/block-reveal/block-reveal.test.ts
aea5723e238df1a322200b22b5d7e42b  src/effects/block-reveal/block-reveal.ts
b5cb0702bdac0d9c75e2d3655297cd71  src/effects/code-trail/code-layer.test.ts
8e8743a90b372895f095d14606986f94  src/effects/code-trail/code-layer.ts
22948063864077b6df4f0a715df875ca  src/effects/code-trail/code-trail.test.ts
d6964b50302136672b91280c7affea8c  src/effects/code-trail/code-trail.ts
b92c4fa65b68c054c36a6e1f3aaab40e  src/effects/code-trail/fake-renderer.ts
8cb9632bddfd5f83304efbf016f7471d  src/effects/code-trail/mask-size.test.ts
7f5fffe68989acaab5ebc476dc34eb8b  src/effects/code-trail/mask-size.ts
33e49b900a14f4a6bacd50dfd5c1b45f  src/effects/code-trail/ogl-renderer.ts
996534015aa4e8b197034896ebc9c83c  src/effects/code-trail/renderer.ts
28ea59824b25e16017ba8d37091570ff  src/effects/compile/block-colors.ts
07ffea8f704a0362260a9662127c2aba  src/effects/compile/cell-glsl.ts
a055808f68b24e95c36d7f82f1b5b74c  src/effects/compile/cell-progress.test.ts
0ec13991752758a92ca0b05c0bfa8439  src/effects/compile/cell-progress.ts
f77d3c5d4f497ce13dce63910bcc5acd  src/effects/compile/code-canvas.ts
b43258abe5b4fbfe3dd15f4395c2ab85  src/effects/compile/code-grid.test.ts
f83e7e4d2584e61194ac253e457bc8bb  src/effects/compile/code-grid.ts
51c9c5213924ffb8d49a383d29248c78  src/effects/compile/compile.test.ts
4ddb5a9c20c1c3ca3b44e40e61648fe8  src/effects/compile/compile.ts
5a137a3fd138f4f080a94f323326b5ff  src/effects/compile/fake-renderer.ts
0bc2133a7ffbb02a90b487888faaaeda  src/effects/compile/ogl-renderer.ts
85b1c3b106d1ebbfa041de2b508fb11a  src/effects/compile/read-pixels.ts
0c3f95657b19b764f0f5afc91a84fd04  src/effects/compile/renderer.ts
e2c0c00475f5db58e775b92e8db70d21  src/effects/compile/shared-renderer.test.ts
181272b7a8dfbc726dfd196715352996  src/effects/compile/shared-renderer.ts
b6eacbd6ffb8758da2d6b2c6307064ed  src/effects/compile/step-queue.test.ts
74cc55778074c74e0e70e3931efe681a  src/effects/compile/step-queue.ts
0705ad745e537d62c53467728d7d7347  src/effects/constellation/constellation.test.ts
6d445a1aaf55c77c12a5d8678441d6b6  src/effects/constellation/constellation.ts
d641107efd97db7d3f30b94cb226ef0f  src/effects/flip-window/flip-geometry.test.ts
e478ca122580a30e6af43d1ee1328038  src/effects/flip-window/flip-geometry.ts
cad92436bdc4529eeda0bc849415f124  src/effects/flip-window/flip-window.test.ts
ec4254b80434f9be067ae3a5525d31bd  src/effects/flip-window/flip-window.ts
3204696e58b855aad2e836ea74edc3f5  src/effects/flip-window/own-styles.ts
8239161e571b0fdb9261ab17c151cddf  src/effects/flip-window/trail-layer.ts
5702629a6ca3b487399ae47106684f68  src/effects/hero-intro/hero-intro.test.ts
4d7ae3e57438f091cfd16c2319ece1e3  src/effects/hero-intro/hero-intro.ts
7ce01b1b3b4b433ab7932421359515c3  src/effects/hero-intro/mark.ts
ca136374ad8011c0bee6c32e19186716  src/effects/scroll-tour/flow-blocks.ts
39eaa9d88c9ef76a156361a44409eda7  src/effects/scroll-tour/scroll-tour.test.ts
2c347ada6a9ed1cd4eeef6d1335fd381  src/effects/scroll-tour/scroll-tour.ts
482092cfc1efada5915b6f17f1fc5e30  src/effects/scroll-tour/tour-change.test.ts
400cd4c7067d29f15a39836c13ad4e67  src/effects/scroll-tour/tour-change.ts
71841ac2fde3318339b722423e864a97  src/effects/scroll-tour/tour-leave.ts
8b05758d74322aa57871578d2216be2d  src/effects/scroll-tour/tour-mover.ts
77d90722e957e154c04c463015693ff5  src/effects/scroll-tour/tour-position.test.ts
c755741a0db6bece154b9189d91f1cfa  src/effects/scroll-tour/tour-position.ts
0222c0c1575879f41f53ba5b7daa7535  src/effects/scroll-tour/tour-scroll.test.ts
60e570861334d8abb435ec05ba65a89a  src/effects/scroll-tour/tour-scroll.ts
801727c11d6e34d8afe50fd85b962d7b  src/effects/scroll-tour/tour-view.ts
b7c237f24ade7dab65da35349eeeb6a6  src/effects/word-rotate/word-rotate.css
ab35002ebdd635738c22312f5b90877f  src/effects/word-rotate/word-rotate.test.ts
20a4cdd5f6e8418e11489929e5e806a4  src/effects/word-rotate/word-rotate.ts
15abfef626e2b216622a022277f6b6a9  src/lib/effect.ts
c8c9d13b94d6cce16a1c06bd297ec23f  src/lib/fonts-ready.ts
be0a56472eb79e253c4e1e6d23aff24a  src/lib/image-shown.test.ts
a5117723657bc3279eab074cbbe56699  src/lib/image-shown.ts
967dee0b53929bfafccd8e8c68090257  src/lib/is-in-viewport.ts
06eec8a89bb19f9d2f426126f213fcd4  src/lib/layout-rect.ts
456e2a0c8843dcf5a3b94137c4b9323c  src/lib/layout-size.test.ts
3a74db9a37659c4e8ddcababdddd2c7c  src/lib/layout-size.ts
092e8bf3e80b9915daf1ad1c8ccf4c53  src/lib/load-font.test.ts
484d0d7bb9f0b21eb4953f49a79bcd00  src/lib/load-font.ts
ac9161e3c86b8772f1c92ad9a93588a7  src/lib/measure-lines.ts
8a252d2bee5809d62a5f5b242b3395c2  src/lib/min-height-box.test.ts
ac96313e9570a38418cdeb354f2a55a7  src/lib/min-height-box.ts
048182b5a9746749f58f015f14f3e396  src/lib/on-enter-viewport.test.ts
13738e2a2df504154e022767a5f5cbb8  src/lib/on-enter-viewport.ts
4591d06088d58dce2d7c520a40472821  src/lib/on-enter-visible.test.ts
f5dd7c33b3f4da26ab9ccf9f4572162c  src/lib/on-enter-visible.ts
8739cd66ec22c52e72c5ba34a6f2221f  src/lib/on-fonts-loaded.test.ts
43f0d0dcd83afd97c323b7098dda7a33  src/lib/on-fonts-loaded.ts
bbef778fe44505006d7d58ae345a757d  src/lib/on-media-change.test.ts
033421488ffc5be954e1ba57ffcb4991  src/lib/on-media-change.ts
c95455dfee6be7042ae2441a844ae79e  src/lib/on-resize.test.ts
9ada42270a32506e3c56a2d1faebcb90  src/lib/on-resize.ts
2c29515bdb66e7ca3c38850dbbc1c3e7  src/lib/on-size-change.test.ts
31c30cfe74e89667577476f0ea70cadb  src/lib/on-size-change.ts
042446c39cdb14bb46a2bc4b8bfc99cc  src/lib/on-viewport-change.test.ts
090ecaa0ee78703f45744502a7bdc4d9  src/lib/on-viewport-change.ts
6bbda0f10c1e7031402a951e61af39eb  src/lib/on-visibility-change.test.ts
e184e3903628cc09fa4e6f2882c33550  src/lib/on-visibility-change.ts
5d9137cccbd44b84e0cd146ee96cd27a  src/lib/pausable-timeout.test.ts
6f945f392ad6d77a2a04ab750ebfbea5  src/lib/pausable-timeout.ts
560d7732cb1a7f8b4f3361286e63dcda  src/lib/prefers-no-hover.test.ts
1296b2fdf1f39fc1a08d9dd9d9b4dce9  src/lib/prefers-no-hover.ts
c0859ffeb7fc475381988336c524eebb  src/lib/prefers-reduced-motion.ts
06f678339ed956325189c4fc01345200  public/borja.webp
4dbe3bb3601b11ef713df8b71548544d  src/data/heroCode.ts
97a1a7d1c06a304aced722c6a3ad7987  src/data/projectCode.ts
a563a408d6f6d027bdd0bac3e70b8c8a  public/bem-dev-favicon-small.svg
f78a6e59640c56d43974032062bef4c4  public/bem-dev.ico
fb133bc97d06ba2b70e1f9d41df8fdf7  public/bem-dev-180.png
```
