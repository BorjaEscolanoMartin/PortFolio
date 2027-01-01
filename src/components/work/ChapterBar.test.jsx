import { afterEach, describe, expect, it } from 'vitest';
import { screen, within } from '@testing-library/react';
import { workStops } from '../../data/work';
import { renderInLanguage } from '../../test-utils';
import WorkChapter from './WorkChapter';

const NAMES = {
  es: ['01 TuyTu Tech', '02 DataInsight AI', '03 Chatbot RAG', '04 Pets', '05 Cuadros de mando', 'LAB Laboratorio'],
  en: ['01 TuyTu Tech', '02 DataInsight AI', '03 RAG Chatbot', '04 Pets', '05 Sales Dashboards', 'LAB Lab'],
};
const KINDS = {
  es: ['Web de una startup', 'Datos e informes con IA', 'IA sobre documentos', 'Aplicación full-stack', 'Power BI y Tableau', 'Cuatro experimentos'],
  en: ['Startup website', 'AI-powered data reports', 'AI for your documents', 'Full-stack app', 'Power BI & Tableau', 'Four experiments'],
};
const barOf = (container) => within(container.querySelector('.chapter-bar'));

describe('ChapterBar', () => {
  afterEach(() => localStorage.clear());

  it.each([
    ['es', 'BEM_DEV, volver al inicio'],
    ['en', 'BEM_DEV, back to the top'],
  ])('has the mark, which takes to the start of the page and says so (%s)', (lang, name) => {
    const { container } = renderInLanguage(<WorkChapter />, lang);
    const home = barOf(container).getByRole('link', { name });
    expect(home).toHaveAttribute('href', '#inicio');
    // The drawing is only for the eye: the name is the link's.
    expect(home.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  });

  it.each([['es', 'Proyectos'], ['en', 'Projects']])('has a button for each project, by its number and its name (%s)', (lang, name) => {
    const { container } = renderInLanguage(<WorkChapter />, lang);
    const buttons = within(barOf(container).getByRole('navigation', { name })).getAllByRole('button');
    expect(buttons).toHaveLength(6);
    for (const [i, button] of buttons.entries()) {
      expect(button).toHaveAccessibleName(NAMES[lang][i]);
      expect(button).toHaveAttribute('data-tour-go', String(i));
    }
  });

  it('knows what each project is, in both languages', () => {
    for (const lang of ['es', 'en']) expect(workStops.map(({ kind }) => kind?.[lang])).toEqual(KINDS[lang]);
  });

  it('has the stack, the next chapter and the pause, in that order, and nothing else', () => {
    const { container } = renderInLanguage(<WorkChapter />, 'es');
    const bar = barOf(container);
    const controls = [bar.getByRole('button', { name: 'Stack' }), bar.getByRole('link', { name: 'Trayectoria' }), bar.getByRole('button', { name: 'Pausar animaciones' })];
    expect([...container.querySelectorAll('.chapter-bar :is(a, button)')].slice(-3)).toEqual(controls);
    expect(container.querySelectorAll('.chapter-bar :is(a, button)')).toHaveLength(10);
    // Only its icon.
    expect(controls[2].textContent).toBe('');
    expect(controls[0]).toHaveAttribute('data-tour-end');
    expect(container.querySelector('.rail')).toBeNull();
  });

  it('marks its links out of the chapter, for the journey to follow them', () => {
    const { container } = renderInLanguage(<WorkChapter />, 'es');
    const links = [...container.querySelectorAll('.chapter-bar a')];
    expect(links.map((link) => link.getAttribute('href'))).toEqual(['#inicio', '#experiencia']);
    for (const link of links) expect(link).toHaveAttribute('data-tour-leave');
  });

  it('never says "parada" nor "stop" in its texts', () => {
    for (const lang of ['es', 'en']) {
      const { container, unmount } = renderInLanguage(<WorkChapter />, lang);
      const bar = container.querySelector('.chapter-bar');
      const texts = [bar.textContent, ...[...bar.querySelectorAll('[aria-label], [title]')].flatMap((el) => [el.getAttribute('aria-label'), el.title])];
      expect(texts.join(' ')).not.toMatch(/parada|\bstops?\b/i);
      unmount();
    }
    expect(screen.queryAllByRole('button')).toHaveLength(0);
  });
});
