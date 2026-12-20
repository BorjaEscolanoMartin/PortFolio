import { describe, expect, it } from 'vitest';
import { minHeightBoxHeight } from './min-height-box';

/** A block whose border box is `height` px tall, with vertical padding 5 + 7 and border 2 + 3. */
function boxed(height: number, boxSizing: 'content-box' | 'border-box') {
  const el = document.createElement('p');
  el.style.boxSizing = boxSizing;
  el.style.paddingTop = '5px';
  el.style.paddingBottom = '7px';
  el.style.borderTop = '2px solid';
  el.style.borderBottom = '3px solid';
  document.body.append(el);
  // jsdom has no layout: the border box height comes from the stubbed rect.
  el.getBoundingClientRect = () => ({ height }) as DOMRect;
  return el;
}

describe('minHeightBoxHeight', () => {
  it('S-word-rotate: minHeightBoxHeight: with content-box, the height without vertical padding and border', () => {
    expect(minHeightBoxHeight(boxed(100.5, 'content-box'))).toBe(100.5 - 5 - 7 - 2 - 3);
  });

  it('S-word-rotate: minHeightBoxHeight: with border-box, the whole border box height', () => {
    expect(minHeightBoxHeight(boxed(100.5, 'border-box'))).toBe(100.5);
  });
});
