# Code copied from lab-efectos

The files listed below are byte-for-byte copies from the lab repository
(`~/proyectos/lab-efectos`, branch `main`) at commit `695825b`.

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

Five helpers have no unit tests in the lab (`effect`, `prefers-reduced-motion`,
`fonts-ready`, `is-in-viewport`, `measure-lines`); they are covered indirectly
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
- `src/components/Hero.jsx` follows the markup of `demos/hero-intro/index.html`, with the
  texts from `src/i18n/ui.jsx`.
- The `<head>` of `index.html` takes the mark script, the preloads and the favicons of
  `demos/hero-intro/index.html`. Differences: the storage key is `portfolio-pause-animations`
  (`PAUSE_ANIMATIONS_KEY`) and the `catch` comment is the Portfolio's; the Ryver Sans files keep
  the Portfolio's names (`/fonts/RyverSans Black.ttf`…); the fontsource path is
  `./node_modules/…` from the project root; the favicons are at the root of `public/`, not in
  `brand/`.

## Copied files (md5)

`public/borja.webp` comes from `demos/code-trail/borja.webp`. `src/data/heroCode.ts` is
`demos/hero-intro/code.ts`, renamed. The three favicons in `public/` come from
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
5702629a6ca3b487399ae47106684f68  src/effects/hero-intro/hero-intro.test.ts
4d7ae3e57438f091cfd16c2319ece1e3  src/effects/hero-intro/hero-intro.ts
7ce01b1b3b4b433ab7932421359515c3  src/effects/hero-intro/mark.ts
b7c237f24ade7dab65da35349eeeb6a6  src/effects/word-rotate/word-rotate.css
ab35002ebdd635738c22312f5b90877f  src/effects/word-rotate/word-rotate.test.ts
20a4cdd5f6e8418e11489929e5e806a4  src/effects/word-rotate/word-rotate.ts
c2f844a6ad729281528f7cdd30f3ba47  src/lib/effect.ts
c8c9d13b94d6cce16a1c06bd297ec23f  src/lib/fonts-ready.ts
335953280c1d97f5e3512f2a5707f239  src/lib/image-shown.test.ts
2d5cb99cf9bf4e01f8ecd89607ba32de  src/lib/image-shown.ts
967dee0b53929bfafccd8e8c68090257  src/lib/is-in-viewport.ts
092e8bf3e80b9915daf1ad1c8ccf4c53  src/lib/load-font.test.ts
484d0d7bb9f0b21eb4953f49a79bcd00  src/lib/load-font.ts
ac9161e3c86b8772f1c92ad9a93588a7  src/lib/measure-lines.ts
8a252d2bee5809d62a5f5b242b3395c2  src/lib/min-height-box.test.ts
ac96313e9570a38418cdeb354f2a55a7  src/lib/min-height-box.ts
048182b5a9746749f58f015f14f3e396  src/lib/on-enter-viewport.test.ts
13738e2a2df504154e022767a5f5cbb8  src/lib/on-enter-viewport.ts
c95455dfee6be7042ae2441a844ae79e  src/lib/on-resize.test.ts
9ada42270a32506e3c56a2d1faebcb90  src/lib/on-resize.ts
2fc6950a900f1a47a0ec2811b44e4c37  src/lib/on-viewport-change.test.ts
a938eda3ffea0d3d7e1966396e6d56e0  src/lib/on-viewport-change.ts
6bbda0f10c1e7031402a951e61af39eb  src/lib/on-visibility-change.test.ts
e184e3903628cc09fa4e6f2882c33550  src/lib/on-visibility-change.ts
5d9137cccbd44b84e0cd146ee96cd27a  src/lib/pausable-timeout.test.ts
6f945f392ad6d77a2a04ab750ebfbea5  src/lib/pausable-timeout.ts
560d7732cb1a7f8b4f3361286e63dcda  src/lib/prefers-no-hover.test.ts
1296b2fdf1f39fc1a08d9dd9d9b4dce9  src/lib/prefers-no-hover.ts
c0859ffeb7fc475381988336c524eebb  src/lib/prefers-reduced-motion.ts
06f678339ed956325189c4fc01345200  public/borja.webp
4dbe3bb3601b11ef713df8b71548544d  src/data/heroCode.ts
a563a408d6f6d027bdd0bac3e70b8c8a  public/bem-dev-favicon-small.svg
f78a6e59640c56d43974032062bef4c4  public/bem-dev.ico
fb133bc97d06ba2b70e1f9d41df8fdf7  public/bem-dev-180.png
```
