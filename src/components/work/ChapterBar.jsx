// src/components/work/ChapterBar.jsx
import { useLanguage } from '../../i18n/useLanguage';
import { usePauseAnimations } from '../../motion/usePauseAnimations';

/** The chapter's own controls. Before the constellation, so that the keyboard can skip its 49 technologies. */
export default function ChapterBar() {
  const { t } = useLanguage();
  const { paused, toggle } = usePauseAnimations();

  return (
    <div className="chapter-bar">
      <a href="#sobre-mi">{t.work.skip}</a>
      <button type="button" onClick={toggle} aria-pressed={paused}>
        {t.nav.pauseAnimations}
      </button>
    </div>
  );
}
