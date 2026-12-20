import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PauseAnimationsProvider } from './PauseAnimationsContext';
import { usePauseAnimations } from './usePauseAnimations';
import { PAUSE_ANIMATIONS_KEY } from './pauseAnimations';

function Consumer() {
  const { paused, toggle } = usePauseAnimations();
  return (
    <button type="button" aria-pressed={paused} onClick={toggle}>
      pause
    </button>
  );
}

const renderWithProvider = () =>
  render(
    <PauseAnimationsProvider>
      <Consumer />
    </PauseAnimationsProvider>,
  );

const button = () => screen.getByRole('button', { name: 'pause' });

describe('pause animations preference', () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(() => vi.restoreAllMocks());

  it('is stored under the key portfolio-pause-animations', () => {
    expect(PAUSE_ANIMATIONS_KEY).toBe('portfolio-pause-animations');
  });

  it('is not paused when nothing is stored', () => {
    renderWithProvider();
    expect(button()).toHaveAttribute('aria-pressed', 'false');
  });

  it('starts paused when "true" is stored', () => {
    window.localStorage.setItem(PAUSE_ANIMATIONS_KEY, 'true');
    renderWithProvider();
    expect(button()).toHaveAttribute('aria-pressed', 'true');
  });

  it('is not paused for any stored value other than "true"', () => {
    window.localStorage.setItem(PAUSE_ANIMATIONS_KEY, 'yes');
    renderWithProvider();
    expect(button()).toHaveAttribute('aria-pressed', 'false');
  });

  it('toggles and stores "true" and "false"', async () => {
    const user = userEvent.setup();
    renderWithProvider();

    await user.click(button());
    expect(button()).toHaveAttribute('aria-pressed', 'true');
    expect(window.localStorage.getItem(PAUSE_ANIMATIONS_KEY)).toBe('true');

    await user.click(button());
    expect(button()).toHaveAttribute('aria-pressed', 'false');
    expect(window.localStorage.getItem(PAUSE_ANIMATIONS_KEY)).toBe('false');
  });

  it('works for the visit when storage is blocked', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    const user = userEvent.setup();
    renderWithProvider();
    expect(button()).toHaveAttribute('aria-pressed', 'false');

    await user.click(button());
    expect(button()).toHaveAttribute('aria-pressed', 'true');
  });

  it('is not paused and toggle does nothing without a provider', async () => {
    const user = userEvent.setup();
    render(<Consumer />);

    await user.click(button());
    expect(button()).toHaveAttribute('aria-pressed', 'false');
    expect(window.localStorage.getItem(PAUSE_ANIMATIONS_KEY)).toBeNull();
  });
});
