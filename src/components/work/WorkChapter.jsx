// src/components/work/WorkChapter.jsx
import { useRef } from 'react';
import { localize } from '../../i18n/localize';
import { useLanguage } from '../../i18n/useLanguage';
import { workStops } from '../../data/work';
import ChapterBar from './ChapterBar';
import Constellation from './Constellation';
import ProjectStop from './ProjectStop';
import { useWorkEffects } from './useWorkEffects';
import './work.css';

/** Also names the section that holds the chapter (Home.jsx). */
const HEADING_ID = 'work-heading';

export default function WorkChapter() {
  const { lang, t } = useLanguage();
  const rootRef = useRef(null);
  useWorkEffects(rootRef, lang, t.work);

  return (
    <div className="work" data-work ref={rootRef}>
      <h2 id={HEADING_ID} className="sr-only">
        {t.work.title}
      </h2>
      <div className="stage" data-tour-stage>
        <ChapterBar />
        <nav className="rail" aria-label={t.work.projects}>
          {workStops.map((stop, i) => (
            <button key={stop.id} type="button" data-tour-go={i}>
              {stop.number}
              <span className="sr-only">{` ${localize(stop.name, lang)}`}</span>
            </button>
          ))}
        </nav>
        <div className="scene" data-tour-scene>
          <p className="word" data-word aria-hidden="true">
            {t.work.word}
          </p>
          <Constellation labelledBy={HEADING_ID} />
        </div>
        {workStops.map((stop) => (
          <ProjectStop key={stop.id} stop={stop} />
        ))}
        <div className="veil" data-tour-veil></div>
      </div>
    </div>
  );
}
