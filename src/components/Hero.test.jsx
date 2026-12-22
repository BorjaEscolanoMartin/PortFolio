import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import Hero from './Hero';
import Footer from './Footer';
import { renderInLanguage } from '../test-utils';
import { ui } from '../i18n/ui';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const publicDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../public');

describe('Hero', () => {
  it('renders in Spanish by default', () => {
    render(<Hero />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Desarrollador Full-Stack');
    expect(screen.getByRole('link', { name: 'Descargar CV' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ver proyectos' })).toHaveAttribute('href', '#proyectos');
  });

  it('renders in English with ?lang=en', () => {
    renderInLanguage(<Hero />, 'en');
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Full-Stack Developer');
    expect(screen.getByText('Available to start immediately')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'View projects' })).toHaveAttribute('href', '#proyectos');
    expect(screen.getByRole('link', { name: '/email' })).toHaveAttribute('href', '#contacto');
    expect(screen.getByAltText('Portrait of Borja Escolano')).toBeInTheDocument();
    expect(screen.getByText(/^I build interfaces, end-to-end web products/)).toBeInTheDocument();
    expect(screen.getByText("VOCATIONAL MASTER'S · AI & Big Data · 2026")).toBeInTheDocument();
  });

  it('offers the Spanish CV in Spanish', () => {
    render(<Hero />);
    const cv = screen.getByRole('link', { name: 'Descargar CV' });
    expect(cv.getAttribute('href')).toMatch(/\/Borja_Escolano_Martin_CV\.pdf$/);
    expect(cv).toHaveAttribute('download', 'Borja_Escolano_Martin_CV.pdf');
  });

  it('offers the English CV in English', () => {
    renderInLanguage(<Hero />, 'en');
    const cv = screen.getByRole('link', { name: 'Download CV' });
    expect(cv.getAttribute('href')).toMatch(/\/Borja_Escolano_Martin_CV_EN\.pdf$/);
    expect(cv).toHaveAttribute('download', 'Borja_Escolano_Martin_CV_EN.pdf');
  });

  it('every CV file offered exists in public/', () => {
    for (const lang of ['es', 'en']) {
      const file = path.join(publicDir, ui[lang].hero.cvFile);
      expect(fs.existsSync(file), `missing ${ui[lang].hero.cvFile}`).toBe(true);
    }
  });
});

describe('Hero redesign (lab-efectos hero-intro)', () => {
  it('has the lab markup the effects hook onto', () => {
    const { container } = render(<Hero />);
    const hero = container.querySelector('[data-hero]');
    expect(hero).not.toBeNull();
    expect(hero.querySelector('[data-hero-glow]')).toHaveAttribute('aria-hidden', 'true');
    expect(hero.querySelectorAll('[data-hero-text]')).toHaveLength(6);

    const name = hero.querySelector('[data-hero-name]');
    expect(name).toHaveTextContent('BEM_DEV');
    expect(name).toHaveAttribute('aria-hidden', 'true');

    const figure = hero.querySelector('[data-hero-figure][data-code-trail]');
    const photo = figure.querySelector('img');
    expect(photo).toHaveAttribute('alt', 'Retrato de Borja Escolano');
    expect(photo.getAttribute('src')).toMatch(/\/borja\.webp$/);
    expect(photo).toHaveAttribute('width', '1200');
    expect(photo).toHaveAttribute('height', '2344');

    const line = hero.querySelector('[data-word-rotate]');
    expect(line.querySelector('[data-word-rotate-word]')).toHaveTextContent('interfaces');
    expect(line.querySelector('[data-word-rotate-cursor]')).not.toBeNull();
  });

  it('reads the rotating line once, as a full sentence', () => {
    render(<Hero />);
    const sentence = screen.getByText(
      'Construyo interfaces, productos web completos, APIs con tests, análisis de datos y soluciones con IA.',
    );
    expect(sentence.closest('[aria-hidden="true"]')).toBeNull();
    expect(sentence.closest('[data-word-rotate]')).not.toBeNull();
    const visible = document.querySelector('[data-word-rotate-word]').closest('[aria-hidden="true"]');
    expect(visible).toHaveTextContent('Construyo interfaces');
  });

  it('shows the title in two parts, the credential and the links', () => {
    render(<Hero />);
    const title = screen.getByRole('heading', { level: 1 });
    expect(title).toHaveTextContent('Desarrollador Full-Stack · Datos e IA aplicada');
    expect(screen.getByText('MÁSTER FP · Inteligencia Artificial y Big Data · 2026')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '/github' })).toHaveAttribute('href', 'https://github.com/BorjaEscolanoMartin/');
    expect(screen.getByRole('link', { name: '/linkedin' })).toHaveAttribute(
      'href',
      'https://www.linkedin.com/in/borja-escolano-martin/',
    );
    expect(screen.getByRole('link', { name: '/email' })).toHaveAttribute('href', '#contacto');
  });

  it('hides the eyebrow dot from screen readers', () => {
    const { container } = render(<Hero />);
    const eyebrow = container.querySelector('.hero__eyebrow');
    const dot = [...eyebrow.querySelectorAll('[aria-hidden="true"]')].find((el) => el.textContent.includes('●'));
    expect(dot).toBeDefined();
    // What a screen reader gets: the eyebrow without its aria-hidden parts.
    const read = eyebrow.cloneNode(true);
    read.querySelectorAll('[aria-hidden="true"]').forEach((el) => el.remove());
    expect(read.textContent).toBe('Disponible para incorporación inmediata');
  });

  it('has no side rails and no technology icon rows (decision 11.7)', () => {
    const { container } = render(<Hero />);
    expect(container.querySelector('#tecnologias')).toBeNull();
    expect(container.querySelector('a[href^="tel:"]')).toBeNull();
    expect(screen.queryByText('DESLIZA ABAJO')).toBeNull();
    expect(screen.queryByText('SÍGUEME')).toBeNull();
  });
});

describe('Footer', () => {
  it('renders in Spanish by default', () => {
    render(<Footer />);
    expect(screen.getByText(/Desarrollador Full-Stack · Datos e IA/)).toBeInTheDocument();
  });

  it('renders in English with ?lang=en', () => {
    renderInLanguage(<Footer />, 'en');
    expect(screen.getByText(/Full-Stack Developer · Data & AI/)).toBeInTheDocument();
  });
});
