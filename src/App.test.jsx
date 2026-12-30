import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import App from './App';

// Design decision: the redesign is full width. The hero and the work chapter go edge to edge
// of the window; the other sections keep their 1280 px container until their own redesign.
describe('App layout', () => {
  it('lays the hero out full width, outside the 1280 px container', () => {
    const { container } = render(<App />);
    const hero = container.querySelector('#inicio');
    expect(hero).not.toBeNull();
    expect(hero.closest('.max-w-7xl')).toBeNull();
  });

  it('lays the work chapter out full width too', () => {
    const { container } = render(<App />);
    const work = container.querySelector('#proyectos');
    expect(work).not.toBeNull();
    expect(work.closest('.max-w-7xl')).toBeNull();
  });

  it('keeps the other sections and the footer in the 1280 px container', () => {
    const { container } = render(<App />);
    for (const id of ['sobre-mi', 'competencias', 'experiencia', 'contacto']) {
      expect(container.querySelector(`#${id}`).closest('.max-w-7xl'), id).not.toBeNull();
    }
    expect(container.querySelector('footer').closest('.max-w-7xl')).not.toBeNull();
  });
});
