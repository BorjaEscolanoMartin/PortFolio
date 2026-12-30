// src/components/work/WorkChapter.jsx
import { useRef } from 'react';
import { useLanguage } from '../../i18n/useLanguage';
import Constellation from './Constellation';
import { useWorkEffects } from './useWorkEffects';
import './work.css';

/** Also names the section that holds the chapter (Home.jsx). */
const HEADING_ID = 'work-heading';

export default function WorkChapter() {
  const { lang, t } = useLanguage();
  const rootRef = useRef(null);
  useWorkEffects(rootRef, lang);

  return (
    <div className="work" data-work ref={rootRef}>
      <h2 id={HEADING_ID} className="work-title">
        {t.work.title}
      </h2>
      <div className="scene">
        <p className="word" data-word aria-hidden="true">
          {t.work.word}
        </p>
        <Constellation labelledBy={HEADING_ID} />
      </div>
    </div>
  );
}
