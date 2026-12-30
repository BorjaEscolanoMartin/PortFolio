import { describe, expect, it } from 'vitest';
import { screen, within } from '@testing-library/react';
import { projects } from '../../data/projects';
import { stack } from '../../data/stack';
import { captureSizes } from '../../data/work';
import { renderInLanguage } from '../../test-utils';
import WorkChapter from './WorkChapter';

const all = (container, selector) => [...container.querySelectorAll(selector)];
const text = (element) => element?.textContent.replace(/\s+/g, ' ').trim();
/** What the label of a window says; its ✓ only shows once the journey has passed. */
const labelText = (label) => text(label).replace('✓', '');

describe('WorkChapter: the constellation', () => {
  it.each([
    ['es', 'Stack y proyectos', ['Frontend · 8 de 8', 'Backend e infra · 12 de 12', 'Datos · 10 de 10', 'IA · 13 de 13', 'Automatización · 6 de 6']],
    ['en', 'Stack and projects', ['Frontend · 8 of 8', 'Backend & infra · 12 of 12', 'Data · 10 of 10', 'AI · 13 of 13', 'Automation · 6 of 6']],
  ])('names the group after its heading and shows the five areas (%s)', (lang, title, areas) => {
    const { container } = renderInLanguage(<WorkChapter />, lang);
    expect(screen.getByRole('heading', { level: 2, name: title })).toBeInTheDocument();
    expect(screen.getByRole('group', { name: title })).toHaveAttribute('data-constellation');
    expect(all(container, '[data-galaxy] h3').map(text)).toEqual(areas);
    // The effect rewrites the counter: it only has the number.
    expect(all(container, '[data-galaxy-count]').map(text)).toEqual(['8', '12', '10', '13', '6']);
  });

  it('shows each technology as a button in its area, with how many projects use it when there are several', () => {
    const { container } = renderInLanguage(<WorkChapter />, 'es');
    expect(all(container, '[data-galaxy]').map((area) => all(area, '[data-tech]').map((tech) => tech.dataset.tech))).toEqual(
      stack.map((area) => area.techs.map((tech) => tech.id)),
    );
    for (const name of ['React · 2', 'Python · 6', 'Docker · 4', 'Vite', 'SQL', 'YOLO (Ultralytics)']) {
      expect(screen.getByRole('button', { name }), name).toBeInTheDocument();
    }
    expect(all(container, '[data-tech][data-main]').map((tech) => tech.dataset.tech)).toEqual([
      'react', 'typescript', 'fastapi', 'python', 'sql', 'pandas', 'scikit-learn', 'power-bi', 'langchain',
    ]);
  });

  it('shows the projects in the order of the chapter, linked to their cases, with the technologies of projects.ts', () => {
    const { container } = renderInLanguage(<WorkChapter />, 'es');
    const windows = all(container, '[data-project]');
    expect(windows.map((one) => one.dataset.project)).toEqual([
      'tuytu-tech', 'data-insight-ai', 'chatbot-rag', 'pets', 'cuadros-de-mando',
      'yolo', 'email-automation', 'domotica-llm', 'iris-ml',
    ]);
    const nameOf = Object.fromEntries(stack.flatMap((area) => area.techs).map((tech) => [tech.id, tech.name]));
    for (const one of windows) {
      const { slug, technologies } = projects.find((project) => project.slug === one.dataset.project);
      expect(one.getAttribute('href')).toBe(`#/proyectos/${slug}`);
      expect(one.dataset.techs.split(' ').map((id) => nameOf[id]), slug).toEqual(technologies);
    }
    expect(all(all(container, '[data-project-group]')[0], '[data-project]')).toHaveLength(4);
  });

  it.each([
    ['es', ['01 TuyTu Tech', '02 DataInsight AI', '03 Chatbot RAG', '04 Pets', '05 Cuadros de mando', 'LAB Laboratorio'], ['YOLO', 'Email Automation', 'Domótica', 'Iris ML'], ' · Toca otra vez para abrir'],
    ['en', ['01 TuyTu Tech', '02 DataInsight AI', '03 RAG Chatbot', '04 Pets', '05 Sales Dashboards', 'LAB Lab'], ['YOLO', 'Email Automation', 'Smart Home', 'Iris ML'], ' · Tap again to open'],
  ])('names every window and every capture of the lab (%s)', (lang, labels, captures, hint) => {
    const { container } = renderInLanguage(<WorkChapter />, lang);
    const shown = all(container, '[data-window-label]');
    expect(shown.map(labelText)).toEqual(labels);
    // The ✓ is only for the eye.
    const checks = all(container, '.window-check');
    expect(checks).toHaveLength(6);
    for (const check of checks) expect(check).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByRole('link', { name: labels[0] })).toHaveAttribute('data-project', 'tuytu-tech');
    // The CSS writes it on mobile, after the label.
    for (const label of shown) expect(label).toHaveAttribute('data-tap-hint', hint);
    const lab = container.querySelector('[data-project-group]');
    expect(within(lab).getAllByRole('link').map((link) => text(link) || link.querySelector('img').alt)).toEqual(captures);
    for (const name of captures) expect(within(lab).getByRole('link', { name })).toBeInTheDocument();
  });

  it.each([
    ['es', 'Tecnologías: Laravel, PostgreSQL, SQL, React, Tailwind CSS, Docker, Nginx, AWS.', 'Proyectos: Chatbot RAG, Pets, Email Automation, Domótica.'],
    ['en', 'Technologies: Laravel, PostgreSQL, SQL, React, Tailwind CSS, Docker, Nginx, AWS.', 'Projects: RAG Chatbot, Pets, Email Automation, Smart Home.'],
  ])('describes what each piece is related to (%s)', (lang, pets, docker) => {
    const { container } = renderInLanguage(<WorkChapter />, lang);
    expect(container.querySelector('[data-project="pets"]')).toHaveAccessibleDescription(pets);
    expect(container.querySelector('[data-tech="docker"]')).toHaveAccessibleDescription(docker);
    for (const piece of all(container, '[data-project], [data-tech]')) expect(piece).toHaveAccessibleDescription();
  });

  it('puts in each miniature its bar and its captures, and the label out of it', () => {
    const { container } = renderInLanguage(<WorkChapter />, 'es');
    const windows = all(container, '.window');
    expect(windows).toHaveLength(6);
    for (const one of windows) {
      const minis = all(one, '[data-mini]');
      expect(minis).toHaveLength(1);
      expect(all(minis[0], '.window-bar')).toHaveLength(1);
      expect(all(minis[0], '[data-shot]')).toHaveLength(one.hasAttribute('data-project-group') ? 4 : 1);
      expect(all(minis[0], '[data-window-label]')).toHaveLength(0);
      expect(all(one, '[data-window-label]')).toHaveLength(1);
    }
  });

  it('says how many projects use a technology, for the size of its dot, when there are several', () => {
    const { container } = renderInLanguage(<WorkChapter />, 'es');
    const uses = Object.fromEntries(all(container, '[data-uses]').map((tech) => [tech.dataset.tech, tech.dataset.uses]));
    expect(uses).toEqual({
      react: '2', typescript: '2', tailwind: '2', supabase: '2', postgresql: '3', docker: '4', python: '6',
      'scikit-learn': '2', ollama: '2', streamlit: '3',
    });
  });

  it.each([['es', 'TRABAJO_', '8'], ['en', 'WORK_', '5']])('has its word behind, only for the eye, sized by its letters (%s)', (lang, word, letters) => {
    const { container } = renderInLanguage(<WorkChapter />, lang);
    const element = container.querySelector('.word');
    // Where workEffects.ts looks for it.
    expect(element).toHaveAttribute('data-word');
    expect(element).toHaveTextContent(word);
    expect(element).toHaveAttribute('aria-hidden', 'true');
    expect(element.querySelector('.word-text').style.getPropertyValue('--letters')).toBe(letters);
    // The effect writes on the word itself.
    expect(element).not.toHaveAttribute('style');
  });

  it('gives each capture its image and its real size, so that nothing moves when it loads', () => {
    const { container } = renderInLanguage(<WorkChapter />, 'es');
    const windows = all(container, '[data-project]');
    expect(windows).toHaveLength(9);
    for (const one of windows) {
      const slug = one.dataset.project;
      const image = one.querySelector('[data-shot] > [data-shot-mask] > img');
      expect(image.getAttribute('src')).toBe(projects.find((project) => project.slug === slug).image);
      expect({ width: Number(image.getAttribute('width')), height: Number(image.getAttribute('height')) }).toEqual(captureSizes[slug]);
    }
  });

  it('leaves to the effect the attributes that it writes', () => {
    const { container } = renderInLanguage(<WorkChapter />, 'es');
    expect(all(container, '[data-tech]')).toHaveLength(49);
    expect(all(container, '[aria-pressed], [data-state], [data-selection], [style]:not(.word-text)')).toEqual([]);
  });
});
