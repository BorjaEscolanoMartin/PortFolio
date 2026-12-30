import { StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { projects } from '../../data/projects';
import { LanguageProvider } from '../../i18n/LanguageContext';
import { PauseAnimationsProvider } from '../../motion/PauseAnimationsContext';
import LanguageSwitch from '../LanguageSwitch';
import WorkChapter from './WorkChapter';

// The real constellation under StrictMode, with the stand-ins of setupBrowserApis.js.
describe('WorkChapter with the real effects', () => {
  let consoleError;
  let consoleWarn;
  beforeEach(() => {
    window.localStorage.clear();
    window.history.replaceState(null, '', '/PortFolio/?lang=es');
    consoleError = vi.spyOn(console, 'error');
    // The constellation warns about a technology that is not in the page.
    consoleWarn = vi.spyOn(console, 'warn');
  });
  afterEach(() => {
    consoleError.mockRestore();
    consoleWarn.mockRestore();
    window.localStorage.clear();
    window.history.replaceState(null, '', '/');
  });

  it('selects, changes language during a selection and unmounts, with one layer of lines and no errors', async () => {
    const { container, unmount } = render(
      <StrictMode>
        <LanguageProvider>
          <PauseAnimationsProvider>
            <LanguageSwitch />
            <WorkChapter />
          </PauseAnimationsProvider>
        </LanguageProvider>
      </StrictMode>,
    );
    const constellation = container.querySelector('[data-constellation]');
    const relations = projects.reduce((sum, project) => sum + project.technologies.length, 0);
    const counts = () => [...constellation.querySelectorAll('[data-galaxy-count]')].map((one) => one.textContent);
    await waitFor(() => expect(constellation.querySelectorAll('svg')).toHaveLength(1), { timeout: 3000 });
    expect(constellation.querySelectorAll('svg line')).toHaveLength(relations);

    fireEvent.click(screen.getByRole('button', { name: 'SQL' }));
    expect(constellation).toHaveAttribute('data-selection', 'tech:sql');
    expect(constellation.querySelector('[data-project="pets"]')).toHaveAttribute('data-state', 'lit');
    await waitFor(() => expect(counts()).toEqual(['0', '0', '1', '0', '0']));

    fireEvent.click(screen.getByRole('button', { name: 'View in English' }));
    // The pinned technology is let go; the rest is as in a page opened in English.
    expect(constellation).not.toHaveAttribute('data-selection');
    expect(counts()).toEqual(['8', '12', '10', '13', '6']);
    expect(constellation.querySelector('[data-galaxy="data"] h3').textContent).toBe('Data · 10 of 10');
    expect(constellation.querySelectorAll('svg')).toHaveLength(1);
    expect(constellation.querySelectorAll('svg line')).toHaveLength(relations);

    fireEvent.click(screen.getByRole('button', { name: 'SQL' }));
    expect(constellation).toHaveAttribute('data-selection', 'tech:sql');

    unmount();
    expect(constellation.querySelectorAll('svg')).toHaveLength(0);
    expect(constellation.querySelectorAll('[data-state], [aria-pressed]')).toHaveLength(0);
    expect(consoleError).not.toHaveBeenCalled();
    expect(consoleWarn).not.toHaveBeenCalled();
  }, 10000);
});
