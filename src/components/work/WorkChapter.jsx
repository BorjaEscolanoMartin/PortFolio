// src/components/work/WorkChapter.jsx
import { useRef } from 'react';
import { useLanguage } from '../../i18n/useLanguage';
import { workStops } from '../../data/work';
import CaseDialog from './CaseDialog';
import ChapterBar from './ChapterBar';
import Constellation from './Constellation';
import ProjectStop from './ProjectStop';
import { useStopRoute } from './useStopRoute';
import { useWorkEffects } from './useWorkEffects';
import './work.css';

/** Also names the section that holds the chapter (Home.jsx). */
const HEADING_ID = 'work-heading';

export default function WorkChapter() {
  const { lang, t } = useLanguage();
  const rootRef = useRef(null);
  const showStop = useWorkEffects(rootRef, lang, t.work);
  useStopRoute(showStop);

  return (
    <>
      <div className="work" data-work ref={rootRef}>
        <h2 id={HEADING_ID} className="sr-only">
          {t.work.title}
        </h2>
        <div className="stage" data-tour-stage>
          <ChapterBar />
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
      <CaseDialog showStop={showStop} />
    </>
  );
}
