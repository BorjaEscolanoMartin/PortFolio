import { StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { LanguageProvider } from '../../i18n/LanguageContext';
import { PAUSE_ANIMATIONS_KEY } from '../../motion/pauseAnimations';
import { PauseAnimationsProvider } from '../../motion/PauseAnimationsContext';
import LanguageSwitch from '../LanguageSwitch';
import PauseAnimationsButton from '../PauseAnimationsButton';
import WorkChapter from './WorkChapter';

// How the chapter starts and stops its effects. The wiring is replaced by a recorder that
// counts live instances; workEffects.test.js checks the wiring itself.
const started = [];
vi.mock('./workEffects', () => ({
  startWorkEffects: vi.fn((root, options) => {
    const instance = { root, options, live: true, setPaused: vi.fn(), refreshTexts: vi.fn(), destroy: vi.fn() };
    instance.destroy.mockImplementation(() => {
      instance.live = false;
    });
    started.push(instance);
    return instance;
  }),
}));

const live = () => started.filter((instance) => instance.live);
const settle = () => new Promise((resolve) => setTimeout(resolve, 50));

function renderChapter({ strict = false } = {}) {
  const tree = (
    <LanguageProvider>
      <PauseAnimationsProvider>
        <LanguageSwitch />
        <PauseAnimationsButton />
        <WorkChapter />
      </PauseAnimationsProvider>
    </LanguageProvider>
  );
  return render(strict ? <StrictMode>{tree}</StrictMode> : tree);
}

describe('WorkChapter effects', () => {
  let htmlLang;
  let title;
  beforeEach(() => {
    started.length = 0;
    window.localStorage.clear();
    htmlLang = document.documentElement.lang;
    title = document.title;
    window.history.replaceState(null, '', '/PortFolio/?lang=es');
  });
  afterEach(() => {
    window.localStorage.clear();
    // The language provider writes ?lang=, <html lang> and the title.
    window.history.replaceState(null, '', '/');
    document.documentElement.lang = htmlLang;
    document.title = title;
  });

  it('starts them once on the chapter, with the pause state', async () => {
    const { container } = renderChapter();
    await waitFor(() => expect(started).toHaveLength(1));
    expect(started[0].root).toBe(container.querySelector('[data-work]'));
    expect(started[0].options).toEqual({ paused: false });
    expect(started[0].refreshTexts).not.toHaveBeenCalled();
  });

  it('under StrictMode (mount, unmount, mount) leaves exactly one live instance', async () => {
    const { unmount } = renderChapter({ strict: true });
    await waitFor(() => expect(live()).toHaveLength(1));
    // Give any late start of the first mount the chance to happen.
    await settle();
    expect(live()).toHaveLength(1);
    unmount();
    expect(live()).toHaveLength(0);
    for (const instance of started) expect(instance.destroy).toHaveBeenCalledTimes(1);
  });

  it('starts nothing when unmounted before they load', async () => {
    const { unmount } = renderChapter();
    unmount();
    await settle();
    expect(started).toHaveLength(0);
  });

  it('starts paused when "Pausar animaciones" was saved as on', async () => {
    window.localStorage.setItem(PAUSE_ANIMATIONS_KEY, 'true');
    renderChapter();
    await waitFor(() => expect(started).toHaveLength(1));
    expect(started[0].options).toEqual({ paused: true });
  });

  it('pauses and resumes them with the pause control, also before they load', async () => {
    renderChapter();
    // The one of the test's header or the chapter's own: both have the same state.
    const [button] = screen.getAllByRole('button', { name: 'Pausar animaciones' });
    // Synchronous click, right after the first render: they have not loaded yet.
    fireEvent.click(button);
    expect(started).toHaveLength(0);
    await waitFor(() => expect(started).toHaveLength(1));
    expect(started[0].options).toEqual({ paused: true });
    fireEvent.click(button);
    expect(started[0].setPaused).toHaveBeenLastCalledWith(false);
    fireEvent.click(button);
    expect(started[0].setPaused).toHaveBeenLastCalledWith(true);
    expect(started).toHaveLength(1);
  });

  it('refreshes them when the language changes, once the new texts are in the page', async () => {
    renderChapter();
    await waitFor(() => expect(started).toHaveLength(1));
    let titleThen = null;
    started[0].refreshTexts.mockImplementation(() => {
      titleThen = started[0].root.querySelector('h2').textContent;
    });
    fireEvent.click(screen.getByRole('button', { name: 'View in English' }));
    expect(started[0].refreshTexts).toHaveBeenCalledTimes(1);
    expect(titleThen).toBe('Stack and projects');
    expect(started).toHaveLength(1);
  });
});
