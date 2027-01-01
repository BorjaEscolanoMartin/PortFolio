import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { projects } from '../../data/projects';
import { workStops } from '../../data/work';
import { localize } from '../../i18n/localize';
import { renderInLanguage } from '../../test-utils';
import CaseDialog from './CaseDialog';

// Here the animation does not load: the case opens and closes at once, with the browser's own dialog.
// e2e/case.spec.js covers the animation, the focus and the place of the page.
vi.mock('./caseView', () => {
  throw new Error('offline');
});

const showStop = vi.fn(() => Promise.resolve());
const at = (slug) => window.history.replaceState(null, '', `/PortFolio/?lang=es#/proyectos/${slug}`);
const dialog = () => screen.findByRole('dialog');

beforeEach(() => showStop.mockClear());
afterEach(() => window.history.replaceState(null, '', '/'));

describe.each(['es', 'en'])('the case of each project (%s)', (lang) => {
  it.each(projects.map((project) => [project.slug, project]))('%s tells what projects.ts has', async (slug, project) => {
    renderInLanguage(<CaseDialog showStop={showStop} />, lang);
    act(() => {
      window.location.hash = `#/proyectos/${slug}`;
    });
    const title = localize(project.title, lang);
    const view = within(await dialog());
    expect(await dialog()).toHaveAccessibleName(title);
    expect(view.getByRole('heading', { level: 2, name: title })).toBeInTheDocument();
    expect(view.getByText(project.description[lang])).toBeInTheDocument();
    expect(view.getByText({ es: { completed: 'Completado', 'in-progress': 'En desarrollo' }, en: { completed: 'Completed', 'in-progress': 'In progress' } }[lang][project.status])).toBeInTheDocument();
    expect(view.getByRole('img')).toHaveAttribute('src', project.image);
    expect(view.getByRole('img')).toHaveAccessibleName(`${lang === 'es' ? 'Captura del proyecto' : 'Screenshot of'} ${title}`);
    expect(view.getAllByRole('listitem').map((item) => item.textContent)).toEqual(project.technologies);
    expect(view.getByText(workStops.find((stop) => stop.projects.includes(slug)).address)).toBeInTheDocument();
    // Only the links that it has, each one in another tab.
    const links = view.queryAllByRole('link').map((link) => [link.textContent, link.getAttribute('href'), link.target, link.rel]);
    expect(links).toEqual(
      [
        ['Demo', project.demoUrl],
        [lang === 'es' ? 'Código' : 'Code', project.githubUrl],
        [lang === 'es' ? 'Informe (PDF)' : 'Report (PDF)', project.reportUrl],
      ]
        .filter(([, href]) => href)
        .map((link) => [...link, '_blank', 'noopener noreferrer']),
    );
    if (project.note) expect(view.getByText(localize(project.note, lang))).toBeInTheDocument();
    expect(view.getByRole('button', { name: lang === 'es' ? 'Volver' : 'Back' })).toBeInTheDocument();
  });
});

describe('CaseDialog without its animation', () => {
  it('has nothing in it while no case is open', () => {
    const { container } = render(<CaseDialog showStop={showStop} />);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(container.querySelector('[data-case]')).toBeEmptyDOMElement();
  });

  it('opened by its address, first takes the page to its stop', async () => {
    let arrive;
    showStop.mockImplementationOnce(() => new Promise((done) => (arrive = done)));
    at('iris-ml');
    render(<CaseDialog showStop={showStop} />);
    await act(() => new Promise((done) => setTimeout(done, 50)));
    expect(showStop).toHaveBeenCalledExactlyOnceWith(5, expect.any(AbortSignal));
    expect(screen.queryByRole('dialog')).toBeNull();
    arrive();
    expect(await dialog()).toBeVisible();
  });

  it.each([
    ['"Volver"', (user) => user.click(screen.getByRole('button', { name: 'Volver' }))],
    ['Escape', (user) => user.keyboard('{Escape}')],
    ['the browser', () => act(() => document.querySelector('dialog').close())],
  ])('%s closes it, cleans the URL and gives the page its scroll back', async (_, leave) => {
    const user = userEvent.setup();
    at('pets');
    render(<CaseDialog showStop={showStop} />);
    await dialog();
    expect(document.documentElement.style.overflowY).toBe('hidden');
    await leave(user);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(() => expect(window.location.hash).toBe('#proyectos'));
    expect(document.documentElement).not.toHaveAttribute('style');
    await waitFor(() => expect(document.querySelector('[data-case]')).toBeEmptyDOMElement());
  });

  it('unmounted with a case open, leaves the page as it was', async () => {
    at('pets');
    const { unmount } = render(<CaseDialog showStop={showStop} />);
    await dialog();
    unmount();
    expect(document.documentElement).not.toHaveAttribute('style');
  });
});
