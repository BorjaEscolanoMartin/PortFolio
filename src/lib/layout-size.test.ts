import { afterEach, describe, expect, it } from 'vitest';
import { layoutSize } from './layout-size';

/** An element with some CSS and the rounded size the browser would give it (jsdom has no layout). */
function createElement(css: string, offsetWidth: number, offsetHeight: number) {
  const el = document.createElement('div');
  el.style.cssText = css;
  Object.defineProperties(el, { offsetWidth: { value: offsetWidth }, offsetHeight: { value: offsetHeight } });
  document.body.append(el);
  return el;
}

describe('layoutSize', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('S-compile: layoutSize: the size with its decimals, not the rounded one', () => {
    expect(layoutSize(createElement('width: 333.33px; height: 187.5px', 333, 188))).toEqual({ width: 333.33, height: 187.5 });
  });

  it('S-compile: layoutSize: counts the padding and the border, whatever the box-sizing', () => {
    const css = 'width: 100.5px; height: 50.25px; padding: 1px 2px 3px 4px; border: solid; border-width: 5px 6px 7px 8px';
    expect(layoutSize(createElement(css, 121, 66))).toEqual({ width: 100.5 + 2 + 4 + 6 + 8, height: 50.25 + 1 + 3 + 5 + 7 });
    expect(layoutSize(createElement(`${css}; box-sizing: border-box`, 101, 50))).toEqual({ width: 100.5, height: 50.25 });
  });

  it('S-compile: layoutSize: a hidden element has no size, and without a size in pixels the rounded one counts', () => {
    expect(layoutSize(createElement('display: none; width: 300px; height: 200px', 0, 0))).toEqual({ width: 0, height: 0 });
    expect(layoutSize(createElement('width: 50%; height: auto', 120, 30))).toEqual({ width: 120, height: 30 });
  });
});
