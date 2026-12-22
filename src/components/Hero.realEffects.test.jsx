import { StrictMode } from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../App';
import { LanguageProvider } from '../i18n/LanguageContext';
import { PauseAnimationsProvider } from '../motion/PauseAnimationsContext';
import { HERO_INTRO_PENDING_ATTR } from '../effects/hero-intro/mark';

// Plan A5: the real effects mounted under StrictMode, switching the language and toggling
// the pause several times. Only the WebGL renderer is replaced, by the lab's own fake
// renderer (jsdom has no WebGL); the rest of each effect runs as in the browser, with the
// jsdom stand-ins of setupBrowserApis.js (plan C1).
vi.mock('../effects/code-trail/ogl-renderer', async () => {
  const { createFakeRenderer } = await import('../effects/code-trail/fake-renderer');
  return { createOglRenderer: createFakeRenderer };
});

const imageProps = ['complete', 'naturalWidth'];
const savedImageProps = {};

describe('Hero with the real effects (A5)', () => {
  let consoleError;

  beforeEach(() => {
    window.localStorage.clear();
    window.history.replaceState(null, '', '/PortFolio/');
    // jsdom never loads images: the photo counts as loaded, so code-trail starts.
    for (const prop of imageProps) {
      savedImageProps[prop] = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, prop);
    }
    Object.defineProperty(HTMLImageElement.prototype, 'complete', { configurable: true, get: () => true });
    Object.defineProperty(HTMLImageElement.prototype, 'naturalWidth', { configurable: true, get: () => 1200 });
    // What the head script does before React: the entry's pieces wait hidden.
    document.documentElement.setAttribute(HERO_INTRO_PENDING_ATTR, '');
    consoleError = vi.spyOn(console, 'error');
  });

  afterEach(() => {
    consoleError.mockRestore();
    for (const prop of imageProps) {
      if (savedImageProps[prop]) Object.defineProperty(HTMLImageElement.prototype, prop, savedImageProps[prop]);
      else delete HTMLImageElement.prototype[prop];
    }
    document.documentElement.removeAttribute(HERO_INTRO_PENDING_ATTR);
    window.localStorage.clear();
    window.history.replaceState(null, '', '/');
  });

  it('switches language and toggles the pause with no React errors: one word, one canvas, entry finished', async () => {
    const user = userEvent.setup();
    const { container } = render(
      <StrictMode>
        <LanguageProvider>
          <PauseAnimationsProvider>
            <App />
          </PauseAnimationsProvider>
        </LanguageProvider>
      </StrictMode>,
    );
    const figure = container.querySelector('[data-code-trail]');

    // The effects load and the entry starts: it removes the head script's mark.
    await waitFor(() => expect(figure.querySelectorAll('canvas')).toHaveLength(1), { timeout: 3000 });
    await waitFor(() => expect(document.documentElement.hasAttribute(HERO_INTRO_PENDING_ATTR)).toBe(false), {
      timeout: 3000,
    });

    // The whole entry plays before the first click: the name's cover is revealed and every
    // piece fades in to opacity 1. (The word does not rotate in jsdom: nothing is ever on
    // screen there, so it never starts; the browser check covers it.)
    const pieces = () => [
      container.querySelector('[data-hero-glow]'),
      figure,
      ...container.querySelectorAll('[data-hero-text]'),
    ];
    expect(container.querySelectorAll('[data-block-reveal-cover]')).toHaveLength(1);
    await waitFor(
      () => {
        expect(container.querySelectorAll('[data-block-reveal-cover]')).toHaveLength(0);
        for (const piece of pieces()) expect(['', '1']).toContain(piece.style.opacity);
      },
      { timeout: 3000 },
    );

    const pause = () => user.click(screen.getAllByRole('button', { pressed: false, name: /pausar animaciones|pause animations/i })[0]);
    const resume = () => user.click(screen.getAllByRole('button', { pressed: true, name: /pausar animaciones|pause animations/i })[0]);
    const english = () => user.click(screen.getAllByRole('button', { name: 'View in English' })[0]);
    const spanish = () => user.click(screen.getAllByRole('button', { name: 'Ver en español' })[0]);

    await english();
    await pause();
    await spanish();
    await resume();
    await english();
    await pause();
    await resume();
    await spanish();
    await pause();
    await resume();
    // Let pending timers and frames of the effects run.
    await new Promise((resolve) => setTimeout(resolve, 300));

    expect(consoleError).not.toHaveBeenCalled();
    expect(container.querySelectorAll('[data-word-rotate-word]')).toHaveLength(1);
    expect(container.querySelectorAll('canvas')).toHaveLength(1);
    expect(figure.querySelectorAll('canvas')).toHaveLength(1);

    // Entry finished: the mark is gone, the name has no covers left and every piece is shown.
    expect(document.documentElement.hasAttribute(HERO_INTRO_PENDING_ATTR)).toBe(false);
    expect(container.querySelectorAll('[data-block-reveal-cover]')).toHaveLength(0);
    expect(pieces()).toHaveLength(8);
    for (const piece of pieces()) expect(['', '1']).toContain(piece.style.opacity);
  }, 15000);
});
