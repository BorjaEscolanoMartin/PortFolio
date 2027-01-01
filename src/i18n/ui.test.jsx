import { describe, it, expect } from 'vitest';
import { ui } from './ui';

describe('ui texts', () => {
  it('has the same hero and nav keys in Spanish and English', () => {
    expect(Object.keys(ui.en.hero).sort()).toEqual(Object.keys(ui.es.hero).sort());
    expect(Object.keys(ui.en.nav).sort()).toEqual(Object.keys(ui.es.nav).sort());
  });

  it('has the same work chapter keys in Spanish and English, all with text', () => {
    expect(ui.es.work).toBeDefined();
    expect(Object.keys(ui.en.work ?? {}).sort()).toEqual(Object.keys(ui.es.work).sort());
    for (const lang of ['es', 'en']) {
      for (const text of Object.values(ui[lang].work)) expect(text.trim()).not.toBe('');
    }
  });

  it('has the redesigned hero texts in Spanish, as in the lab demo', () => {
    const { hero, nav } = ui.es;
    expect(hero.titleParts).toEqual(['Desarrollador Full-Stack ·', 'Datos e IA aplicada']);
    expect(hero.linePrefix).toBe('Construyo');
    expect(hero.words).toEqual([
      'interfaces',
      'productos web completos',
      'APIs con tests',
      'análisis de datos',
      'soluciones con IA',
    ]);
    expect(hero.lineSentence).toBe(
      'Construyo interfaces, productos web completos, APIs con tests, análisis de datos y soluciones con IA.',
    );
    expect(hero.credential).toBe('MÁSTER FP · Inteligencia Artificial y Big Data · 2026');
    expect(hero.portraitAlt).toBe('Retrato de Borja Escolano');
    expect(nav.pauseAnimations).toBe('Pausar animaciones');
  });

  it('has the redesigned hero texts in English, as approved', () => {
    const { hero, nav } = ui.en;
    expect(hero.titleParts).toEqual(['Full-Stack Developer ·', 'Data & Applied AI']);
    expect(hero.linePrefix).toBe('I build');
    expect(hero.words).toEqual(['interfaces', 'end-to-end web products', 'tested APIs', 'data analytics', 'AI solutions']);
    expect(hero.lineSentence).toBe(
      'I build interfaces, end-to-end web products, tested APIs, data analytics and AI solutions.',
    );
    expect(hero.credential).toBe("VOCATIONAL MASTER'S · AI & Big Data · 2026");
    expect(hero.portraitAlt).toBe('Portrait of Borja Escolano');
    expect(nav.pauseAnimations).toBe('Pause animations');
  });

  it.each(['es', 'en'])('the screen-reader sentence (%s) starts with the prefix and names every word', (lang) => {
    const { linePrefix, words, lineSentence } = ui[lang].hero;
    expect(words).toHaveLength(5);
    expect(lineSentence.startsWith(`${linePrefix} `)).toBe(true);
    for (const word of words) expect(lineSentence).toContain(word);
  });

  it.each(['es', 'en'])('has non-empty redesigned texts (%s)', (lang) => {
    const { hero, nav } = ui[lang];
    expect(hero.titleParts).toHaveLength(2);
    for (const text of [...hero.titleParts, hero.linePrefix, ...hero.words, hero.credential, hero.portraitAlt, nav.pauseAnimations]) {
      expect(typeof text).toBe('string');
      expect(text.trim()).not.toBe('');
    }
  });
});
