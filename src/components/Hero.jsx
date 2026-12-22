// src/components/Hero.jsx
// Markup of lab-efectos' hero-intro demo (695825b). The data-* attributes are where the
// effects (entry, code trail, word rotation) hook on; useHeroEffects mounts them.
import { useEffect, useRef } from 'react';
import { useLanguage } from '../i18n/useLanguage';
import { usePauseAnimations } from '../motion/usePauseAnimations';
import './hero.css';

const GITHUB_URL = 'https://github.com/BorjaEscolanoMartin/';
const LINKEDIN_URL = 'https://www.linkedin.com/in/borja-escolano-martin/';

/** The effects' module, requested once and shared by every mount (StrictMode mounts twice). */
let heroEffectsModule = null;
function loadHeroEffects() {
  heroEffectsModule ??= import('./heroEffects').catch((error) => {
    // A failed load is not kept: a later mount asks again.
    heroEffectsModule = null;
    throw error;
  });
  return heroEffectsModule;
}

/** The hero's pieces, by the data attributes the effects hook onto. */
function findHeroElements(root) {
  return {
    hero: root,
    glow: root.querySelector('[data-hero-glow]'),
    name: root.querySelector('[data-hero-name]'),
    texts: [...root.querySelectorAll('[data-hero-text]')],
    line: root.querySelector('[data-word-rotate]'),
    figure: root.querySelector('[data-code-trail]'),
  };
}

/**
 * Starts the hero's effects once, after the first render, and stops them on unmount. The
 * effects arrive by dynamic import() (GSAP and OGL in their own chunk); a mount undone before
 * they arrive (StrictMode's first one, in development) never starts them. The words and the
 * pause state are read when they start; later pause changes go to the live effects.
 */
function useHeroEffects(rootRef, words) {
  const { paused } = usePauseAnimations();
  const effectsRef = useRef(null);
  const pausedRef = useRef(paused);
  const wordsRef = useRef(words);

  useEffect(() => {
    wordsRef.current = words;
    // A language change after the effects started: the line rotates the new words.
    effectsRef.current?.setWords(words);
  }, [words]);

  useEffect(() => {
    pausedRef.current = paused;
    effectsRef.current?.setPaused(paused);
  }, [paused]);

  useEffect(() => {
    let cancelled = false;
    loadHeroEffects().then(
      ({ startHeroEffects }) => {
        if (cancelled || !rootRef.current) return;
        effectsRef.current = startHeroEffects(findHeroElements(rootRef.current), {
          paused: pausedRef.current,
          words: wordsRef.current,
        });
      },
      // Only a failed load is silenced: the hero stays as written and the head script's
      // safety net shows anything it hid. An error while starting the effects is not caught.
      () => {},
    );
    return () => {
      cancelled = true;
      effectsRef.current?.destroy();
      effectsRef.current = null;
    };
  }, [rootRef]);
}

export default function Hero() {
  const { lang, t } = useLanguage();
  const { hero } = t;
  const rootRef = useRef(null);
  useHeroEffects(rootRef, hero.words);

  return (
    <div className="hero" data-hero ref={rootRef}>
      <div className="hero__glow" data-hero-glow aria-hidden="true"></div>
      <div className="hero__content">
        <p className="hero__eyebrow" data-hero-text>
          {/* The dot is decoration: screen readers skip it (in the lab it is CSS ::before content). */}
          <span aria-hidden="true">● </span>
          {hero.available}
        </p>
        <h1 className="hero__title" data-hero-text>
          <span className="hero__title-part">{hero.titleParts[0]}</span>{' '}
          <span className="hero__title-part">{hero.titleParts[1]}</span>
        </h1>
        <p className="hero__line" data-hero-text data-word-rotate>
          <span className="sr-only">{hero.lineSentence}</span>
          {/*
            One aria-hidden wrapper for the whole visible line, so the prefix is not read twice.
            Keyed by language: word-rotate rewrites the word's text, so a new language gets new
            nodes and React never updates text the effect has changed.
          */}
          <span aria-hidden="true" key={lang}>
            {hero.linePrefix} <span data-word-rotate-word>{hero.words[0]}</span>
            <span data-word-rotate-cursor></span>
          </span>
        </p>
        <p className="hero__credential" data-hero-text>
          {hero.credential}
        </p>
        <div className="hero__actions" data-hero-text>
          <a className="hero__button hero__button--primary" href="#proyectos">
            {hero.viewProjects} <span aria-hidden="true">→</span>
          </a>
          <a
            className="hero__button"
            href={`${import.meta.env.BASE_URL}${hero.cvFile}`}
            download={hero.cvFile}
          >
            {hero.downloadCv} <span aria-hidden="true">↓</span>
          </a>
        </div>
        <ul className="hero__links" data-hero-text>
          <li>
            <a href={GITHUB_URL} target="_blank" rel="noreferrer">
              /github <span aria-hidden="true">↗</span>
            </a>
          </li>
          <li>
            <a href={LINKEDIN_URL} target="_blank" rel="noreferrer">
              /linkedin <span aria-hidden="true">↗</span>
            </a>
          </li>
          <li>
            <a href="#contacto">
              /email <span aria-hidden="true">↗</span>
            </a>
          </li>
        </ul>
      </div>
      <div className="hero__visual">
        {/* The giant name behind the figure; the header already carries the brand for screen readers. */}
        <p className="hero__name" data-hero-name aria-hidden="true">
          BEM_DEV
        </p>
        <div className="hero__figure" data-hero-figure data-code-trail>
          <img
            src={`${import.meta.env.BASE_URL}borja.webp`}
            width="1200"
            height="2344"
            alt={hero.portraitAlt}
            fetchPriority="high"
          />
        </div>
      </div>
    </div>
  );
}
