import { afterEach, describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { projects } from '../../data/projects';
import { captureSizes, workStops } from '../../data/work';
import { localize } from '../../i18n/localize';
import { PauseAnimationsProvider } from '../../motion/PauseAnimationsContext';
import { renderInLanguage } from '../../test-utils';
import PauseAnimationsButton from '../PauseAnimationsButton';
import WorkChapter from './WorkChapter';

const text = (element) => element.textContent.replace(/\s+/g, ' ').trim();
const project = (slug) => projects.find((one) => one.slug === slug);
/** Name and address of each link. */
const linksOf = (element) => within(element).queryAllByRole('link').map((link) => [text(link), link.getAttribute('href')]);

const NAMES = {
  es: ['TuyTu Tech', 'DataInsight AI', 'Chatbot RAG', 'Pets', 'Cuadros de mando', 'Laboratorio'],
  en: ['TuyTu Tech', 'DataInsight AI', 'RAG Chatbot', 'Pets', 'Sales Dashboards', 'Lab'],
};

/** Under each window, the technologies by area: in the order of stack.ts, or in the one that work.ts chooses. */
const STACKS = {
  es: [
    'Frontend React TypeScript Backend Cloudflare Workers Supabase PostgreSQL',
    'Frontend TypeScript Next.js Backend FastAPI Celery Supabase PostgreSQL Datos Python pandas statsmodels scikit-learn IA Claude API',
    'Backend Docker Datos Python IA LangChain Chroma Gemini API Ollama Streamlit',
    'Frontend React Tailwind CSS Backend Laravel PostgreSQL Docker Nginx AWS Datos SQL',
    'Datos Power BI DAX Power Query Tableau Excel',
    'Datos Python IA OpenCV Keras Automatización Robot Framework',
  ],
  en: [
    'Frontend React TypeScript Backend Cloudflare Workers Supabase PostgreSQL',
    'Frontend TypeScript Next.js Backend FastAPI Celery Supabase PostgreSQL Data Python pandas statsmodels scikit-learn AI Claude API',
    'Backend Docker Data Python AI LangChain Chroma Gemini API Ollama Streamlit',
    'Frontend React Tailwind CSS Backend Laravel PostgreSQL Docker Nginx AWS Data SQL',
    'Data Power BI DAX Power Query Tableau Excel',
    'Data Python AI OpenCV Keras Automation Robot Framework',
  ],
};

describe('WorkChapter: the stops', () => {
  it.each(['es', 'en'])('shows one article per stop, in order, after the constellation, with its approved texts (%s)', (lang) => {
    const { container } = renderInLanguage(<WorkChapter />, lang);
    const stops = screen.getAllByRole('article');
    expect(stops.map((stop) => text(within(stop).getByRole('heading', { level: 3 })))).toEqual(NAMES[lang]);
    const constellation = container.querySelector('[data-constellation]');
    for (const [i, stop] of stops.entries()) {
      const { number, line, points } = workStops[i];
      expect(stop).toHaveAccessibleName(NAMES[lang][i]);
      expect(constellation.compareDocumentPosition(stop) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(within(stop).getByText(number)).toBeInTheDocument();
      expect(within(stop).getByText(line[lang])).toBeInTheDocument();
      expect(within(stop).getAllByRole('listitem').map(text)).toEqual(
        points.map((point) => (point.name ? `${localize(point.name, lang)}: ${point.text[lang]}` : point.text[lang])),
      );
      expect(text(stop.querySelector('[data-stack]'))).toBe(STACKS[lang][i]);
    }
  });

  it.each([
    ['es', ['Demo', 'Código', 'Informe (PDF)'], 'de'],
    ['en', ['Demo', 'Code', 'Report (PDF)'], 'for'],
  ])('gives each project the buttons that it has, said with its name, and its note (%s)', (lang, [demo, code, report], of) => {
    renderInLanguage(<WorkChapter />, lang);
    const stops = screen.getAllByRole('article').slice(0, 5);
    const kinds = [[demo], [demo, code], [demo, code], [code], [demo, code, report]];
    for (const [i, stop] of stops.entries()) {
      const { id } = workStops[i];
      const { demoUrl, githubUrl, reportUrl, note } = project(id);
      const href = { [demo]: demoUrl, [code]: githubUrl, [report]: reportUrl };
      expect(linksOf(stop)).toEqual(kinds[i].map((kind) => [`${kind} ${of} ${NAMES[lang][i]}`, href[kind]]));
      // What leaves the site opens apart, as in the rest of the page.
      for (const link of within(stop).getAllByRole('link')) {
        expect(link).toHaveAttribute('target', '_blank');
        expect(link).toHaveAttribute('rel', 'noopener noreferrer');
      }
      expect(stop.querySelector('.panel-note')?.textContent).toBe(note && localize(note, lang));
    }
  });

  it.each([
    ['es', ['YOLO', 'Email Automation', 'Domótica', 'Iris']],
    ['en', ['YOLO', 'Email Automation', 'Smart Home', 'Iris']],
  ])('in the lab, each name and each capture, with its label, opens its case, and there are no buttons (%s)', (lang, names) => {
    renderInLanguage(<WorkChapter />, lang);
    const slugs = ['yolo', 'email-automation', 'domotica-llm', 'iris-ml'];
    expect(linksOf(screen.getByRole('article', { name: NAMES[lang][5] }))).toEqual(
      [...names, ...names].map((name, i) => [name, `#/proyectos/${slugs[i % 4]}`]),
    );
  });

  it.each([
    ['es', 'Captura del proyecto', ['TuyTu Tech', 'DataInsight AI', 'Chatbot RAG', 'Pets', 'Cuadros de mando', 'YOLO', 'Email Automation', 'Domótica', 'Iris ML']],
    ['en', 'Screenshot of', ['TuyTu Tech', 'DataInsight AI', 'RAG Chatbot', 'Pets', 'Sales Dashboards', 'YOLO', 'Email Automation', 'Smart Home', 'Iris ML']],
  ])('shows in each window its address and its captures, named and with their real size (%s)', (lang, alt, names) => {
    renderInLanguage(<WorkChapter />, lang);
    const stops = screen.getAllByRole('article');
    for (const [i, stop] of stops.entries()) expect(within(stop).getByText(workStops[i].address)).toBeInTheDocument();
    const images = stops.flatMap((stop) => within(stop).getAllByRole('img'));
    expect(images.map((image) => image.alt)).toEqual(names.map((name) => `${alt} ${name}`));
    const slugs = workStops.flatMap((stop) => stop.projects);
    for (const [i, image] of images.entries()) {
      expect(image.getAttribute('src')).toBe(project(slugs[i]).image);
      expect({ width: Number(image.getAttribute('width')), height: Number(image.getAttribute('height')) }).toEqual(captureSizes[slugs[i]]);
    }
  });
});

describe('WorkChapter: the open project', () => {
  it.each([
    ['es', '100% · ✓ compilado'],
    ['en', '100% · ✓ compiled'],
  ])('says under each window that it is built, only for the eye (%s)', (lang, built) => {
    renderInLanguage(<WorkChapter />, lang);
    const commands = ['01_tuytu-tech', '02_data-insight-ai', '03_chatbot-rag', '04_pets', '05_cuadros-de-mando', 'LAB_laboratorio'];
    for (const [i, stop] of screen.getAllByRole('article').entries()) {
      const log = stop.querySelector('[data-log]');
      expect(log, 'the log').not.toBeNull();
      const command = within(log).getByText((_, el) => el.tagName === 'P' && text(el) === `$ npm run build -- ${commands[i]}`);
      const status = within(log).getByText(built);
      for (const one of [command, status]) expect(one.closest('[aria-hidden="true"]')).not.toBeNull();
      // The technologies are for everyone.
      expect(stop.querySelector('[data-stack]').closest('[aria-hidden]')).toBeNull();
    }
  });

  it('keeps the points a list for Safari, which forgets the ones without their marks', () => {
    renderInLanguage(<WorkChapter />, 'es');
    for (const stop of screen.getAllByRole('article')) expect(within(stop).getByRole('list')).toHaveAttribute('role', 'list');
  });

  it('has where to draw the trail over its capture, except in the lab', () => {
    renderInLanguage(<WorkChapter />, 'es');
    const images = screen.getAllByRole('article').map((stop) => stop.querySelector('[data-trail]')?.querySelectorAll('[data-code] img').length ?? 0);
    expect(images).toEqual([1, 1, 1, 1, 1, 0]);
  });
});

describe('WorkChapter: the bar', () => {
  afterEach(() => localStorage.clear());

  it.each([
    ['es', 'Trayectoria'],
    ['en', 'Background'],
  ])('leaves the chapter, to the next one (%s)', (lang, name) => {
    const { container } = renderInLanguage(<WorkChapter />, lang);
    const skip = screen.getByRole('link', { name });
    expect(skip).toHaveAttribute('href', '#experiencia');
    // Before the 49 technologies, for the keyboard.
    expect(skip.compareDocumentPosition(container.querySelector('[data-constellation]')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('has the same pause as the header', async () => {
    const user = userEvent.setup();
    const { container } = render(
      <PauseAnimationsProvider>
        <header><PauseAnimationsButton /></header>
        <WorkChapter />
      </PauseAnimationsProvider>,
    );
    const ofHeader = within(container.querySelector('header')).getByRole('button');
    const ofChapter = within(container.querySelector('[data-work]')).getByRole('button', { name: 'Pausar animaciones' });
    expect(ofChapter).toHaveAttribute('aria-pressed', 'false');
    await user.click(ofChapter);
    for (const button of [ofHeader, ofChapter]) expect(button).toHaveAttribute('aria-pressed', 'true');
    await user.click(ofHeader);
    for (const button of [ofHeader, ofChapter]) expect(button).toHaveAttribute('aria-pressed', 'false');
  });
});
