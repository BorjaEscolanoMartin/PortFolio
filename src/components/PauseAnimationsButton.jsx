// src/components/PauseAnimationsButton.jsx
import { FaPause, FaPlay } from 'react-icons/fa';
import { useLanguage } from '../i18n/useLanguage';
import { usePauseAnimations } from '../motion/usePauseAnimations';

// Always in the header bar, never inside the mobile menu. Below 768 px only the icon shows
// (header.css); the accessible name is the label in every size (plan C3).
export default function PauseAnimationsButton() {
  const { t } = useLanguage();
  const { paused, toggle } = usePauseAnimations();
  const Icon = paused ? FaPlay : FaPause;

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={paused}
      aria-label={t.nav.pauseAnimations}
      title={t.nav.pauseAnimations}
      className="site-header__pause"
    >
      <Icon aria-hidden="true" focusable="false" />
      <span className="site-header__pause-text">{t.nav.pauseAnimations}</span>
    </button>
  );
}
