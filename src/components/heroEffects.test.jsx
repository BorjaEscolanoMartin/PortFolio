import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { HERO_CODE } from '../data/heroCode';
import Hero from './Hero';
import { startHeroEffects } from './heroEffects';
import { heroIntro as heroIntroFactory } from '../effects/hero-intro/hero-intro';

// The four effects are replaced by recorders: these tests check how the page wires them
// (the lab demo's main.ts), not the effects themselves, which have their own tests.
const calls = [];
function fakeInstance(effect) {
  return { effect, pause: vi.fn(), resume: vi.fn(), destroy: vi.fn(), play: vi.fn(), isRevealed: () => false };
}
function recorder(effect) {
  return vi.fn((el, options) => {
    const instance = fakeInstance(effect);
    calls.push({ effect, el, options, instance });
    return instance;
  });
}
vi.mock('../effects/word-rotate/word-rotate', () => ({ wordRotate: recorder('wordRotate') }));
vi.mock('../effects/code-trail/code-trail', () => ({ codeTrail: recorder('codeTrail') }));
vi.mock('../effects/block-reveal/block-reveal', () => ({ blockReveal: recorder('blockReveal') }));
vi.mock('../effects/hero-intro/hero-intro', () => ({ heroIntro: recorder('heroIntro') }));

const WORDS = ['interfaces', 'productos web completos'];

// Static markup, so no hook of Hero starts effects of its own during these tests.
function heroElements() {
  document.body.innerHTML = renderToStaticMarkup(<Hero />);
  const hero = document.querySelector('[data-hero]');
  return {
    hero,
    glow: hero.querySelector('[data-hero-glow]'),
    name: hero.querySelector('[data-hero-name]'),
    texts: [...hero.querySelectorAll('[data-hero-text]')],
    line: hero.querySelector('[data-word-rotate]'),
    figure: hero.querySelector('[data-code-trail]'),
  };
}

function byEffect(effect) {
  const call = calls.find((recorded) => recorded.effect === effect);
  expect(call, `${effect} was not created`).toBeDefined();
  return call;
}

describe('startHeroEffects', () => {
  beforeEach(() => {
    calls.length = 0;
  });

  it('creates the four effects in the lab order, with the word paused', () => {
    const elements = heroElements();
    startHeroEffects(elements, { paused: false, words: WORDS });

    expect(calls.map((call) => call.effect)).toEqual(['wordRotate', 'codeTrail', 'blockReveal', 'heroIntro']);

    const word = byEffect('wordRotate');
    expect(word.el).toBe(elements.line);
    expect(word.options).toEqual({ words: WORDS });
    expect(word.instance.pause).toHaveBeenCalledTimes(1);
    // Paused at once, before the entry exists: the entry resumes it when its line is in.
    expect(word.instance.pause.mock.invocationCallOrder[0]).toBeLessThan(
      vi.mocked(heroIntroFactory).mock.invocationCallOrder[0],
    );

    const trail = byEffect('codeTrail');
    expect(trail.el).toBe(elements.figure);
    // The lab demo's values (trail.ts), chosen on real screens.
    expect(trail.options).toEqual({ code: HERO_CODE, trailThickness: 22, haloOpacityPercent: 50, haloWidthPercent: 30 });
    expect(trail.instance.pause).not.toHaveBeenCalled();

    const name = byEffect('blockReveal');
    expect(name.el).toBe(elements.name);
    expect(name.options).toEqual({ trigger: 'manual' });

    const entry = byEffect('heroIntro');
    expect(entry.el).toBe(elements.hero);
    // No timing option: hero-intro's defaults apply only when a key is missing, not undefined (L20).
    expect(entry.options).toEqual({
      glow: elements.glow,
      name: name.instance,
      figure: elements.figure,
      texts: elements.texts,
      // A stand-in with the word's whole interface (checked below): the language can replace
      // the word, and the entry keeps what it receives.
      wordRotate: expect.objectContaining({
        pause: expect.any(Function),
        resume: expect.any(Function),
        destroy: expect.any(Function),
      }),
      wordLine: elements.line,
      immediate: false,
    });
    // The entry gets a stable stand-in for the word, which forwards to the current instance
    // (the language can replace it, commit 13).
    const stand = entry.options.wordRotate;
    expect(stand).not.toBe(word.instance);
    stand.resume();
    expect(word.instance.resume).toHaveBeenCalledTimes(1);
    stand.pause();
    expect(word.instance.pause).toHaveBeenCalledTimes(2);
    stand.destroy();
    expect(word.instance.destroy).toHaveBeenCalledTimes(1);
  });

  it('starts paused: the entry shows its final state at once and the trail is paused', () => {
    const effects = startHeroEffects(heroElements(), { paused: true, words: WORDS });
    expect(byEffect('heroIntro').options.immediate).toBe(true);
    expect(byEffect('codeTrail').instance.pause).toHaveBeenCalledTimes(1);
    expect(byEffect('wordRotate').instance.pause).toHaveBeenCalledTimes(1);

    // Resuming from a paused start sets the word and the trail moving.
    effects.setPaused(false);
    for (const effect of ['heroIntro', 'wordRotate', 'codeTrail']) {
      expect(byEffect(effect).instance.resume, effect).toHaveBeenCalledTimes(1);
    }
  });

  it('pauses and resumes the entry, the word and the trail', () => {
    const effects = startHeroEffects(heroElements(), { paused: false, words: WORDS });
    const instances = ['heroIntro', 'wordRotate', 'codeTrail'].map((effect) => byEffect(effect).instance);
    const pauses = instances.map((instance) => instance.pause.mock.calls.length);

    effects.setPaused(true);
    instances.forEach((instance, i) => expect(instance.pause).toHaveBeenCalledTimes(pauses[i] + 1));
    instances.forEach((instance) => expect(instance.resume).not.toHaveBeenCalled());

    // The same state again changes nothing.
    effects.setPaused(true);
    instances.forEach((instance, i) => expect(instance.pause).toHaveBeenCalledTimes(pauses[i] + 1));

    effects.setPaused(false);
    instances.forEach((instance) => expect(instance.resume).toHaveBeenCalledTimes(1));
    effects.setPaused(false);
    instances.forEach((instance) => expect(instance.resume).toHaveBeenCalledTimes(1));
  });

  it('destroys the word once, even when the entry has destroyed its stand-in', () => {
    const effects = startHeroEffects(heroElements(), { paused: false, words: WORDS });
    byEffect('heroIntro').options.wordRotate.destroy();
    effects.destroy();
    expect(byEffect('wordRotate').instance.destroy).toHaveBeenCalledTimes(1);
  });

  it('destroys the entry, the word and the trail (the entry owns the name)', () => {
    const effects = startHeroEffects(heroElements(), { paused: false, words: WORDS });
    effects.destroy();
    for (const effect of ['heroIntro', 'wordRotate', 'codeTrail']) {
      expect(byEffect(effect).instance.destroy, effect).toHaveBeenCalledTimes(1);
    }
    expect(byEffect('blockReveal').instance.destroy).not.toHaveBeenCalled();
  });

  describe('setWords (the language changed)', () => {
    const EN = ['interfaces', 'end-to-end web products'];
    const words = () => calls.filter((call) => call.effect === 'wordRotate');
    function wordAt(index) {
      const call = words()[index];
      expect(call, `word instance ${index} was not created`).toBeDefined();
      return call;
    }

    it('replaces the word with one in the new words, on the same line, held until the entry releases it', () => {
      const elements = heroElements();
      const effects = startHeroEffects(elements, { paused: false, words: WORDS });
      const [first] = words();

      effects.setWords(EN);
      expect(words()).toHaveLength(2);
      const second = wordAt(1);
      expect(first.instance.destroy).toHaveBeenCalledTimes(1);
      expect(second.el).toBe(elements.line);
      expect(second.options).toEqual({ words: EN });
      // The entry has not released the word yet: the new one waits too.
      expect(second.instance.pause).toHaveBeenCalledTimes(1);
      expect(second.instance.resume).not.toHaveBeenCalled();

      // The entry releases the word through its stand-in: it reaches the new instance.
      byEffect('heroIntro').options.wordRotate.resume();
      expect(second.instance.resume).toHaveBeenCalledTimes(1);
      expect(first.instance.resume).not.toHaveBeenCalled();
    });

    it('keeps the new word rotating when the entry had already released the old one', () => {
      const effects = startHeroEffects(heroElements(), { paused: false, words: WORDS });
      byEffect('heroIntro').options.wordRotate.resume();
      effects.setWords(EN);
      const second = wordAt(1);
      expect(second.instance.pause).not.toHaveBeenCalled();
    });

    it('keeps the new word still while the animations are paused, and resumes it after', () => {
      const effects = startHeroEffects(heroElements(), { paused: false, words: WORDS });
      byEffect('heroIntro').options.wordRotate.resume();
      effects.setPaused(true);
      effects.setWords(EN);
      const second = wordAt(1);
      expect(second.instance.pause).toHaveBeenCalledTimes(1);
      effects.setPaused(false);
      expect(second.instance.resume).toHaveBeenCalledTimes(1);
    });

    it('creates no word and touches none after destroy', () => {
      const effects = startHeroEffects(heroElements(), { paused: false, words: WORDS });
      const [first] = words();
      effects.destroy();
      effects.setWords(EN);
      expect(words()).toHaveLength(1);
      expect(first.instance.destroy).toHaveBeenCalledTimes(1);
    });

    it('pauses, resumes and destroys the current word, not the replaced one', () => {
      const effects = startHeroEffects(heroElements(), { paused: false, words: WORDS });
      const [first] = words();
      effects.setWords(EN);
      const second = wordAt(1);
      const firstCalls = [first.instance.pause.mock.calls.length, first.instance.resume.mock.calls.length];
      effects.setPaused(true);
      effects.setPaused(false);
      effects.destroy();
      expect([first.instance.pause.mock.calls.length, first.instance.resume.mock.calls.length]).toEqual(firstCalls);
      expect(first.instance.destroy).toHaveBeenCalledTimes(1);
      expect(second.instance.destroy).toHaveBeenCalledTimes(1);
      expect(second.instance.resume).toHaveBeenCalledTimes(1);
    });
  });
});
