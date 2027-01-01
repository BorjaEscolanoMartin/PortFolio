import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import WorkChapter from './WorkChapter';

const requested = vi.hoisted(() => vi.fn());
vi.mock('./workEffects', () => {
  requested();
  throw new Error('offline');
});

describe('WorkChapter when its effects do not load', () => {
  // Vitest also fails the run on an unhandled rejection.
  it('stays as written, with everything in view', async () => {
    const { container } = render(<WorkChapter />);
    await vi.waitFor(() => expect(requested).toHaveBeenCalled());
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(screen.getByRole('button', { name: 'React · 2' })).toBeVisible();
    expect(container.querySelectorAll('[data-constellation] a')).toHaveLength(9);
    // Those, the 9 buttons of the projects, the 4 names and the 4 captures of the lab, the mark and "Trayectoria".
    expect(screen.getAllByRole('link')).toHaveLength(28);
    expect(container.querySelectorAll('[data-state], [data-constellation] [aria-pressed], [style]')).toHaveLength(0);
  });
});
