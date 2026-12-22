// src/components/Header.jsx
import { FaBars, FaTimes } from 'react-icons/fa';
import LanguageSwitch from './LanguageSwitch';
import PauseAnimationsButton from './PauseAnimationsButton';
import { useMobileMenu } from './useMobileMenu';
import { useLanguage } from '../i18n/useLanguage';
import './header.css';

// The three chapters, on provisional targets until each one is redesigned (plan DD2).
// Anchors stay in Spanish in both languages so shared links keep working.
const NAV_LINKS = [
  { href: '#proyectos', key: 'work' },
  { href: '#experiencia', key: 'background' },
  { href: '#contacto', key: 'contact' },
];

/**
 * Laid over the top of the hero; it scrolls away with the page. The links are in the bar from
 * 768 px and in the menu below that (header.css hides the other copy); the pause button and
 * the language switch are always in the bar.
 */
export default function Header() {
  const { t } = useLanguage();
  const { isOpen, close, buttonProps, panelProps } = useMobileMenu();
  const MenuIcon = isOpen ? FaTimes : FaBars;
  const links = NAV_LINKS.map(({ href, key }) => (
    <a key={key} href={href} onClick={close}>
      {t.nav[key]}
    </a>
  ));

  return (
    <header className="site-header">
      <a href="#inicio" className="site-header__brand" onClick={close}>
        {/* Decorative brand icon, inline (no request of its own): the link's name is the text. */}
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="149 148 692 692"
          width="32"
          height="32"
          className="site-header__icon"
          aria-hidden="true"
          focusable="false"
        >
          <path
            fill="#a3e635"
            fillRule="evenodd"
            d="M150 148H724L840 264V420L775 494L840 572V732L730 840H150Z M260 260V722H680L723 670V572L677 494L723 416V310L676 260Z"
          />
          <path fill="#ecece6" d="M352 410L468 477V517L352 584V543L429 497L352 452Z M485 549H606V584H485Z" />
        </svg>
        BEM_DEV
      </a>

      <nav className="site-header__nav" aria-label={t.nav.label}>
        {links}
      </nav>

      <div className="site-header__controls">
        <PauseAnimationsButton />
        <LanguageSwitch />
        <button type="button" {...buttonProps} className="site-header__menu-button" aria-label={t.nav.menu}>
          <MenuIcon size={24} aria-hidden="true" focusable="false" />
        </button>
      </div>

      {/* Always in the page, so the button's aria-controls names it, and hidden while closed. */}
      <nav {...panelProps} className="site-header__menu" aria-label={t.nav.label}>
        {links}
      </nav>
    </header>
  );
}
