import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { act, render, screen, cleanup, within } from '@testing-library/react';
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
    expect(screen.getByRole('link', { name: 'Trabajo' })).toHaveAttribute('href', '#proyectos');
    expect(screen.getByRole('link', { name: 'Trayectoria' })).toHaveAttribute('href', '#experiencia');
    expect(screen.getByRole('link', { name: 'Contacto' })).toHaveAttribute('href', '#contacto');

    cleanup();
    renderInLanguage(<Header />, 'en');

    expect(screen.getByRole('link', { name: 'Work' })).toHaveAttribute('href', '#proyectos');
    expect(screen.getByRole('link', { name: 'Background' })).toHaveAttribute('href', '#experiencia');
    expect(screen.getByRole('link', { name: 'Contact' })).toHaveAttribute('href', '#contacto');
  });

  it('keeps the mobile switch outside the hamburger menu', async () => {
    const user = userEvent.setup();
    render(
      <LanguageProvider>
        <Header />
      </LanguageProvider>,
    );

    // One switch for every width, in the bar.
    expect(screen.getAllByRole('button', { name: 'View in English' })).toHaveLength(1);

    await user.click(screen.getByRole('button', { name: 'Menú' }));

    expect(screen.getAllByRole('button', { name: 'View in English' })).toHaveLength(1);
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

  it('has a pause-animations toggle in the bar, outside the menu', async () => {
    const user = userEvent.setup();
    renderHeader();

    const buttons = screen.getAllByRole('button', { name: 'Pausar animaciones' });
    expect(buttons).toHaveLength(1);
    for (const button of buttons) {
      expect(button).toHaveAttribute('aria-pressed', 'false');
      // Icon-only below md: the icon is decorative and the name stays "Pausar animaciones".
      expect(button.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    }

    await user.click(buttons[0]);

    for (const button of screen.getAllByRole('button', { name: 'Pausar animaciones' })) {
      expect(button).toHaveAttribute('aria-pressed', 'true');
    }
    expect(window.localStorage.getItem(PAUSE_ANIMATIONS_KEY)).toBe('true');

    await user.click(screen.getAllByRole('button', { name: 'Pausar animaciones' })[0]);

    for (const button of screen.getAllByRole('button', { name: 'Pausar animaciones' })) {
      expect(button).toHaveAttribute('aria-pressed', 'false');
    }
    expect(window.localStorage.getItem(PAUSE_ANIMATIONS_KEY)).toBe('false');

    await user.click(screen.getByRole('button', { name: 'Menú' }));
    expect(screen.getAllByRole('button', { name: 'Pausar animaciones' })).toHaveLength(1);
  });

  it('shows the stored preference and names the toggle in English', () => {
    window.localStorage.setItem(PAUSE_ANIMATIONS_KEY, 'true');
    window.history.replaceState(null, '', '/PortFolio/?lang=en');
    renderHeader();

    const buttons = screen.getAllByRole('button', { name: 'Pause animations' });
    expect(buttons).toHaveLength(1);
    for (const button of buttons) expect(button).toHaveAttribute('aria-pressed', 'true');
  });
});

describe('Header mobile menu', () => {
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
        <Header />
        <p>Outside the header</p>
      </LanguageProvider>,
    );
  // The menu is found through the button: aria-controls has to name an element that exists.
  const menuButton = () => screen.getByRole('button', { name: 'Menú' });
  const menuPanel = () => {
    const panel = document.getElementById(menuButton().getAttribute('aria-controls'));
    expect(panel, 'the element aria-controls names').not.toBeNull();
    return panel;
  };
  const expectClosed = () => {
    expect(menuButton()).toHaveAttribute('aria-expanded', 'false');
    expect(menuPanel()).not.toBeVisible();
  };
  const expectOpen = () => {
    expect(menuButton()).toHaveAttribute('aria-expanded', 'true');
    expect(menuPanel()).toBeVisible();
  };

  it('names the button in the active language, the same open and closed', async () => {
    const user = userEvent.setup();
    renderInLanguage(<Header />, 'en');
    await user.click(screen.getByRole('button', { name: 'Menu' }));
    expect(screen.getByRole('button', { name: 'Menu' })).toBeInTheDocument();
  });

  it('says whether it is open and which element it controls, hidden while closed', async () => {
    const user = userEvent.setup();
    renderHeader();
    expectClosed();

    await user.click(menuButton());
    expectOpen();
    expect(within(menuPanel()).getByRole('link', { name: /^contacto$/i })).toBeVisible();

    await user.click(menuButton());
    expectClosed();
  });

  it('goes from the button to the first link with Tab', async () => {
    const user = userEvent.setup();
    renderHeader();
    await user.click(menuButton());
    await user.tab();
    expect(within(menuPanel()).getAllByRole('link')[0]).toHaveFocus();
    expectOpen();
  });

  it('closes with Escape and gives the focus back to the button', async () => {
    const user = userEvent.setup();
    renderHeader();
    await user.click(menuButton());
    await user.tab();
    await user.keyboard('{Escape}');
    expectClosed();
    expect(menuButton()).toHaveFocus();
  });

  it('leaves the focus alone when Escape is pressed with the menu closed', async () => {
    const user = userEvent.setup();
    renderHeader();
    const brand = screen.getByRole('link', { name: 'BEM_DEV' });
    brand.focus();
    await user.keyboard('{Escape}');
    expect(brand).toHaveFocus();
  });

  it('closes when one of its links is followed', async () => {
    const user = userEvent.setup();
    renderHeader();
    await user.click(menuButton());
    await user.click(within(menuPanel()).getByRole('link', { name: /^contacto$/i }));
    expectClosed();
  });

  it('closes on a press outside the button and the panel, not on one inside the panel', async () => {
    const user = userEvent.setup();
    renderHeader();
    await user.click(menuButton());
    await user.pointer({ keys: '[MouseLeft]', target: menuPanel() });
    expectOpen();
    await user.pointer({ keys: '[MouseLeft]', target: screen.getByText('Outside the header') });
    expectClosed();
  });

  it('closes when the focus leaves the button and the panel, backwards or forwards', async () => {
    const user = userEvent.setup();
    render(
      <LanguageProvider>
        <Header />
        <a href="#after">After the header</a>
      </LanguageProvider>,
    );
    await user.click(menuButton());
    await user.tab({ shift: true });
    expect(menuButton()).not.toHaveFocus();
    expectClosed();

    await user.click(menuButton());
    const links = within(menuPanel()).getAllByRole('link');
    for (const link of links) {
      await user.tab();
      expect(link).toHaveFocus();
      expectOpen();
    }
    await user.tab();
    expect(screen.getByRole('link', { name: 'After the header' })).toHaveFocus();
    expectClosed();
  });

  it('closes when the window reaches 768 px (48rem), where the links are in the bar', async () => {
    const queries = [];
    vi.spyOn(window, 'matchMedia').mockImplementation((media) => {
      const query = Object.assign(new EventTarget(), { media, matches: false });
      queries.push(query);
      return query;
    });
    const change = (matches) =>
      act(() => {
        for (const query of queries.filter(({ media }) => media === '(width >= 48rem)')) {
          query.dispatchEvent(Object.assign(new Event('change'), { matches }));
        }
      });
    const user = userEvent.setup();
    renderHeader();
    await user.click(menuButton());
    change(false);
    expectOpen();
    change(true);
    expectClosed();
  });
});

describe('Header chapters', () => {
  const labels = (nav) => within(nav).getAllByRole('link').map((link) => link.textContent);

  it.each([
    ['es', 'Principal', 'Menú', ['Trabajo', 'Trayectoria', 'Contacto']],
    ['en', 'Main', 'Menu', ['Work', 'Background', 'Contact']],
  ])('has the three chapters, and only them, in the bar and in the menu (%s)', async (lang, name, menu, chapters) => {
    const user = userEvent.setup();
    renderInLanguage(<Header />, lang);
    expect(labels(screen.getByRole('navigation', { name }))).toEqual(chapters);

    await user.click(screen.getByRole('button', { name: menu }));
    const navs = screen.getAllByRole('navigation', { name });
    expect(navs).toHaveLength(2);
    for (const nav of navs) expect(labels(nav)).toEqual(chapters);
    // The brand and the two copies of the chapters: "HABLEMOS" is gone.
    expect(screen.getAllByRole('link')).toHaveLength(7);
  });
});
