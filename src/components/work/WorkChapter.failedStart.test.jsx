import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from '@testing-library/react';
import WorkChapter from './WorkChapter';

const failure = new Error('cannot start');
vi.mock('./workEffects', () => ({
  startWorkEffects: vi.fn(() => {
    throw failure;
  }),
}));

afterEach(() => vi.restoreAllMocks());

describe('WorkChapter when its effects fail to start', () => {
  it('gives back the room of the journey, with everything in view, and the error is still reported', async () => {
    // A large screen.
    const { matchMedia } = window;
    vi.spyOn(window, 'matchMedia').mockImplementation((media) => ({ ...matchMedia(media), matches: media.includes('min-width') }));
    const reported = [];
    const onError = (event) => {
      event.preventDefault();
      reported.push(event.error);
    };
    window.addEventListener('error', onError);
    try {
      const { container } = render(<WorkChapter />);
      const chapter = container.querySelector('[data-work]');
      expect(chapter).toHaveAttribute('data-mode', 'tour');
      await vi.waitFor(() => expect(reported).toEqual([failure]));
      expect(chapter).not.toHaveAttribute('data-mode');
      expect(chapter).not.toHaveAttribute('style');
    } finally {
      window.removeEventListener('error', onError);
    }
  });
});
