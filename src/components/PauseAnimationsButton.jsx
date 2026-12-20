// src/components/PauseAnimationsButton.jsx
import { FaPause, FaPlay } from 'react-icons/fa';
import { useLanguage } from '../i18n/useLanguage';
import { usePauseAnimations } from '../motion/usePauseAnimations';

// Always in the header bar, never inside the mobile menu. Below xl only the icon shows;
// the accessible name is the label in every size (plan C3, provisional for desktop).
export default function PauseAnimationsButton({ className = '' }) {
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
      className={`flex items-center gap-2 rounded-full border border-gray-700 p-2 xl:px-3 xl:py-1 text-xs font-bold whitespace-nowrap transition-colors ${
        paused ? 'bg-lime-400 text-black' : 'text-white hover:text-lime-400'
      } ${className}`}
    >
      <Icon aria-hidden="true" focusable="false" />
      <span className="hidden xl:inline">{t.nav.pauseAnimations}</span>
    </button>
  );
}
