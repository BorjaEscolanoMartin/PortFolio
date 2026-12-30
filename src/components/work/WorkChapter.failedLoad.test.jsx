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
    expect(screen.getAllByRole('link')).toHaveLength(9);
    expect(container.querySelectorAll('[data-state], [aria-pressed], [style]:not(.word-text)')).toHaveLength(0);
  });
});
