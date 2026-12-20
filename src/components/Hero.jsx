// src/components/Hero.jsx
// Markup of lab-efectos' hero-intro demo (695825b). The data-* attributes are where the
// effects (entry, code trail, word rotation) hook on; they are mounted in a later step.
import { useLanguage } from '../i18n/useLanguage';
import './hero.css';

const GITHUB_URL = 'https://github.com/BorjaEscolanoMartin/';
const LINKEDIN_URL = 'https://www.linkedin.com/in/borja-escolano-martin/';

export default function Hero() {
  const { t } = useLanguage();
  const { hero } = t;

  return (
    <div className="hero" data-hero>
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
          {/* One aria-hidden wrapper for the whole visible line, so the prefix is not read twice. */}
          <span aria-hidden="true">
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
