import { describe, expect, it } from 'vitest';
import { loadFont } from './load-font';

/** A font set whose `load` answers as given and records what it was asked for. */
function fakeFonts(load: () => Promise<FontFace[]>) {
  const requested: string[] = [];
  return {
    requested,
    load(font: string) {
      requested.push(font);
      return load();
    },
  };
}

describe('loadFont', () => {
  it('S-code-trail: loadFont: once the font has loaded, resolves with the requested family', async () => {
    const fonts = fakeFonts(async () => [{} as FontFace]);
    await expect(loadFont("'JetBrains Mono', monospace", 11, fonts)).resolves.toBe("'JetBrains Mono', monospace");
    expect(fonts.requested).toEqual(["11px 'JetBrains Mono', monospace"]);
  });
  it('S-code-trail: loadFont: if loading fails, resolves with monospace', async () => {
    const fonts = fakeFonts(() => Promise.reject(new Error('network')));
    await expect(loadFont("'JetBrains Mono', monospace", 11, fonts)).resolves.toBe('monospace');
  });
  it('S-code-trail: loadFont: if no font face was loaded (none matches the family), resolves with monospace', async () => {
    const fonts = fakeFonts(async () => []);
    await expect(loadFont("'JetBrains Mono', monospace", 11, fonts)).resolves.toBe('monospace');
  });
});
