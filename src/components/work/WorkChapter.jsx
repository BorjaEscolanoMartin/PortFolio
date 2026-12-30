// src/components/work/WorkChapter.jsx
import { useLanguage } from '../../i18n/useLanguage';
import Constellation from './Constellation';
import './work.css';

/** Also names the section that holds the chapter (Home.jsx). */
const HEADING_ID = 'work-heading';

export default function WorkChapter() {
  const { t } = useLanguage();

  return (
    <div className="work" data-work>
      <h2 id={HEADING_ID} className="work-title">
        {t.work.title}
      </h2>
      <Constellation labelledBy={HEADING_ID} />
    </div>
  );
}
