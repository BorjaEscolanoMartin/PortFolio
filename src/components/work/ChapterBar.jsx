// src/components/work/ChapterBar.jsx
import { workStops } from '../../data/work';
import { localize } from '../../i18n/localize';
import { useLanguage } from '../../i18n/useLanguage';
import { usePauseAnimations } from '../../motion/usePauseAnimations';
import BrandMark from '../BrandMark';

/**
 * The chapter's bar: where the journey is, its projects as a small constellation, and the controls.
 * Before the constellation, so that the keyboard can skip its 49 technologies. chapterBar.ts writes
 * where the journey is and draws the lines; out of the journey there are only the last two controls.
 */
export default function ChapterBar() {
  const { lang, t } = useLanguage();
  const { paused, toggle } = usePauseAnimations();

  return (
    <div className="chapter-bar" data-bar data-paused={paused ? '' : undefined}>
      <a href="#inicio" className="bar-home" data-tour-leave aria-label={t.work.home}>
        <BrandMark size={28} />
      </a>
      {/* Not a live region: it would never stop talking. */}
      <p className="bar-where">
        <span className="bar-roll" data-where></span>
      </p>
      <nav className="bar-net" data-net aria-label={t.work.projects}>
        <ol>
          {workStops.map((stop, i) => (
            <li key={stop.id}>
              <button type="button" data-tour-go={i} data-kind={localize(stop.kind, lang)}>
                <i className="bar-star"></i>
                <span className="bar-number">{stop.number}</span>{' '}
                <span className="sr-only">{localize(stop.name, lang)}</span>
              </button>
            </li>
          ))}
        </ol>
      </nav>
      <div className="bar-controls">
        <button type="button" className="bar-stack" data-tour-end>
          Stack
        </button>
        {/* Provisional: its chapter does not exist yet (plan U21). */}
        <a href="#experiencia" data-tour-leave>
          {t.nav.background}
          <svg viewBox="0 0 10 12" aria-hidden="true" focusable="false">
            <path d="M5 1v9M1.5 6.5L5 10l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.7" />
          </svg>
        </a>
        <button
          type="button"
          className="bar-pause"
          onClick={toggle}
          aria-pressed={paused}
          aria-label={t.nav.pauseAnimations}
          title={t.nav.pauseAnimations}
        >
          <svg viewBox="0 0 16 16" aria-hidden="true" focusable="false">
            <path fill="currentColor" d={paused ? 'M4 2.5l9 5.5-9 5.5z' : 'M4 3h3v10H4zM9 3h3v10H9z'} />
          </svg>
        </button>
      </div>
    </div>
  );
}
