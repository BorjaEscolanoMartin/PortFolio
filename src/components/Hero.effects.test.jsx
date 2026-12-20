import { StrictMode } from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import Hero from './Hero';
import PauseAnimationsButton from './PauseAnimationsButton';
import { PauseAnimationsProvider } from '../motion/PauseAnimationsContext';
import { PAUSE_ANIMATIONS_KEY } from '../motion/pauseAnimations';
import { ui } from '../i18n/ui';

// How Hero starts and stops its effects. The orchestration is replaced by a recorder that
// counts live instances; heroEffects.test.jsx checks the orchestration itself.
const started = [];
vi.mock('./heroEffects', () => ({
  startHeroEffects: vi.fn((elements, options) => {
    const instance = { elements, options, live: true, setPaused: vi.fn(), destroy: vi.fn() };
    instance.destroy.mockImplementation(() => {
      instance.live = false;
    });
    started.push(instance);
    return instance;
  }),
}));

const live = () => started.filter((instance) => instance.live);

function renderHero({ strict = false } = {}) {
  const tree = (
    <PauseAnimationsProvider>
      <PauseAnimationsButton />
      <Hero />
    </PauseAnimationsProvider>
  );
  return render(strict ? <StrictMode>{tree}</StrictMode> : tree);
}

describe('Hero effects', () => {
  beforeEach(() => {
    started.length = 0;
    window.localStorage.clear();
  });
  afterEach(() => {
    window.localStorage.clear();
  });

  it('starts the effects once with the hero pieces, the Spanish words and the pause state', async () => {
    const { container } = renderHero();
    await waitFor(() => expect(started).toHaveLength(1));
    const [{ elements, options }] = started;
    const hero = container.querySelector('[data-hero]');
    expect(elements.hero).toBe(hero);
    expect(elements.glow).toBe(hero.querySelector('[data-hero-glow]'));
    expect(elements.name).toBe(hero.querySelector('[data-hero-name]'));
    expect(elements.texts).toEqual([...hero.querySelectorAll('[data-hero-text]')]);
    expect(elements.texts).toHaveLength(6);
    expect(elements.line).toBe(hero.querySelector('[data-word-rotate]'));
    expect(elements.figure).toBe(hero.querySelector('[data-code-trail]'));
    expect(options).toEqual({ paused: false, words: ui.es.hero.words });
  });

  it('under StrictMode (mount, unmount, mount) leaves exactly one live instance', async () => {
    const { unmount } = renderHero({ strict: true });
    await waitFor(() => expect(live()).toHaveLength(1));
    // Give any late start of the first mount the chance to happen.
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(live()).toHaveLength(1);

    unmount();
    expect(live()).toHaveLength(0);
    started.forEach((instance) => expect(instance.destroy.mock.calls.length).toBeLessThanOrEqual(1));
  });

  it('starts nothing when unmounted before the effects load', async () => {
    const { unmount } = renderHero();
    unmount();
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(started).toHaveLength(0);
  });

  it('destroys the effects when the hero unmounts', async () => {
    const { unmount } = renderHero();
    await waitFor(() => expect(started).toHaveLength(1));
    unmount();
    expect(started[0].destroy).toHaveBeenCalledTimes(1);
  });

  it('starts paused when "Pausar animaciones" was saved as on', async () => {
    window.localStorage.setItem(PAUSE_ANIMATIONS_KEY, 'true');
    renderHero();
    await waitFor(() => expect(started).toHaveLength(1));
    expect(started[0].options.paused).toBe(true);
  });

  it('pauses and resumes the effects with the pause control', async () => {
    const user = userEvent.setup();
    renderHero();
    await waitFor(() => expect(started).toHaveLength(1));
    const button = screen.getByRole('button', { name: 'Pausar animaciones' });

    await user.click(button);
    expect(started[0].setPaused).toHaveBeenLastCalledWith(true);
    await user.click(button);
    expect(started[0].setPaused).toHaveBeenLastCalledWith(false);
    expect(started).toHaveLength(1);
  });

  it('applies a pause toggled before the effects load', async () => {
    renderHero();
    // Synchronous click, right after the first render: the effects have not loaded yet.
    fireEvent.click(screen.getByRole('button', { name: 'Pausar animaciones' }));
    expect(started).toHaveLength(0);
    await waitFor(() => expect(started).toHaveLength(1));
    expect(started[0].options.paused).toBe(true);
  });
});
