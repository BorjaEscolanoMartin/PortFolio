import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { projects } from './projects';
import { captureSizes } from './work';

/** Width and height in the header of a WebP file (lossy, lossless or extended). */
function webpSize(path) {
  const bytes = readFileSync(path);
  switch (bytes.toString('latin1', 12, 16)) {
    case 'VP8 ':
      return { width: bytes.readUInt16LE(26) & 0x3fff, height: bytes.readUInt16LE(28) & 0x3fff };
    case 'VP8L': {
      const bits = bytes.readUInt32LE(21);
      return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
    }
    case 'VP8X':
      return { width: bytes.readUIntLE(24, 3) + 1, height: bytes.readUIntLE(27, 3) + 1 };
    default:
      throw new Error(`${path} is not a WebP file`);
  }
}

describe('captures of the projects', () => {
  it.each(projects.map(({ slug, image }) => [slug, image]))('%s declares the real size of its capture', (slug, image) => {
    const file = image.slice(import.meta.env.BASE_URL.length);
    expect(captureSizes[slug]).toEqual(webpSize(`public/${file}`));
  });
});
