import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import Header from './Header';
import { LanguageProvider } from '../i18n/LanguageContext';
import { renderInLanguage } from '../test-utils';
import { PauseAnimationsProvider } from '../motion/PauseAnimationsContext';
import { PAUSE_ANIMATIONS_KEY } from '../motion/pauseAnimations';

describe('Header language switch', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.history.replaceState(null, '', '/PortFolio/');
    vi.spyOn(window.navigator, 'language', 'get').mockReturnValue('es-ES');
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('marks Spanish as active by default and switches to English', async () => {
    const user = userEvent.setup();
    render(
      <LanguageProvider>
        <Header />
      </LanguageProvider>,
    );

    const [esButton] = screen.getAllByRole('button', { name: 'Ver en español' });
    const [enButton] = screen.getAllByRole('button', { name: 'View in English' });
    expect(esButton).toHaveAttribute('aria-pressed', 'true');
    expect(enButton).toHaveAttribute('aria-pressed', 'false');

    await user.click(enButton);

    expect(enButton).toHaveAttribute('aria-pressed', 'true');
    expect(esButton).toHaveAttribute('aria-pressed', 'false');
    expect(document.documentElement.lang).toBe('en');
  });

  it('translates the navigation and keeps the Spanish anchors', () => {
    render(
      <LanguageProvider>
        <Header />
      </LanguageProvider>,
    );
    expect(screen.getByRole('link', { name: 'SOBRE MÍ' })).toHaveAttribute('href', '#sobre-mi');

    cleanup();
    renderInLanguage(<Header />, 'en');

    expect(screen.getByRole('link', { name: 'ABOUT' })).toHaveAttribute('href', '#sobre-mi');
    expect(screen.getByRole('link', { name: 'SKILLS' })).toHaveAttribute('href', '#competencias');
    expect(screen.getByRole('link', { name: "LET'S TALK" })).toHaveAttribute('href', '#contacto');
  });

  it('keeps the mobile switch outside the hamburger menu', async () => {
    const user = userEvent.setup();
    render(
      <LanguageProvider>
        <Header />
      </LanguageProvider>,
    );

    // Desktop + mobile switches are both in the bar, with the menu closed.
    expect(screen.getAllByRole('button', { name: 'View in English' })).toHaveLength(2);

    await user.click(screen.getByRole('button', { name: 'Toggle menu' }));

    expect(screen.getAllByRole('button', { name: 'View in English' })).toHaveLength(2);
  });
});

describe('Header brand and pause control', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.history.replaceState(null, '', '/PortFolio/');
    vi.spyOn(window.navigator, 'language', 'get').mockReturnValue('es-ES');
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  const renderHeader = () =>
    render(
      <LanguageProvider>
        <PauseAnimationsProvider>
          <Header />
        </PauseAnimationsProvider>
      </LanguageProvider>,
    );

  it('draws the brand icon inline and hidden from screen readers; the link is named by its text', () => {
    renderHeader();

    const brand = screen.getByRole('link', { name: 'BEM_DEV' });
    expect(brand).toHaveAttribute('href', '#inicio');
    expect(brand.querySelector('img')).toBeNull();
    const icon = brand.querySelector('svg');
    expect(icon).not.toBeNull();
    expect(icon).toHaveAttribute('aria-hidden', 'true');
    expect(icon).toHaveAttribute('focusable', 'false');
  });

  it('has a pause-animations toggle in the desktop and mobile bars, outside the menu', async () => {
    const user = userEvent.setup();
    renderHeader();

    const buttons = screen.getAllByRole('button', { name: 'Pausar animaciones' });
    expect(buttons).toHaveLength(2);
    for (const button of buttons) {
      expect(button).toHaveAttribute('aria-pressed', 'false');
      // Icon-only below xl: the icon is decorative and the name stays "Pausar animaciones".
      expect(button.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    }

    await user.click(buttons[0]);

    for (const button of screen.getAllByRole('button', { name: 'Pausar animaciones' })) {
      expect(button).toHaveAttribute('aria-pressed', 'true');
    }
    expect(window.localStorage.getItem(PAUSE_ANIMATIONS_KEY)).toBe('true');

    await user.click(screen.getAllByRole('button', { name: 'Pausar animaciones' })[1]);

    for (const button of screen.getAllByRole('button', { name: 'Pausar animaciones' })) {
      expect(button).toHaveAttribute('aria-pressed', 'false');
    }
    expect(window.localStorage.getItem(PAUSE_ANIMATIONS_KEY)).toBe('false');

    await user.click(screen.getByRole('button', { name: 'Toggle menu' }));
    expect(screen.getAllByRole('button', { name: 'Pausar animaciones' })).toHaveLength(2);
  });

  it('shows the stored preference and names the toggle in English', () => {
    window.localStorage.setItem(PAUSE_ANIMATIONS_KEY, 'true');
    window.history.replaceState(null, '', '/PortFolio/?lang=en');
    renderHeader();

    const buttons = screen.getAllByRole('button', { name: 'Pause animations' });
    expect(buttons).toHaveLength(2);
    for (const button of buttons) expect(button).toHaveAttribute('aria-pressed', 'true');
  });
});
