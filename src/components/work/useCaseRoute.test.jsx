import { StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { useCaseRoute } from './useCaseRoute';

// The URL says which case of the lab is open: #/proyectos/<slug> (plan U4, D2 and 4.5).

const START = '/PortFolio/?lang=es';
const hash = () => window.location.hash;
/** Follows a link of the page, as the browser does after its click. */
const follow = (to) => act(async () => {
  const changed = new Promise((done) => window.addEventListener('hashchange', done, { once: true }));
  window.location.hash = to;
  await changed;
});
const goBack = () => act(async () => {
  const changed = new Promise((done) => window.addEventListener('hashchange', done, { once: true }));
  window.history.back();
  await changed;
});
const settle = () => act(() => new Promise((done) => setTimeout(done, 50)));

let back;
beforeEach(() => {
  window.history.pushState(null, '', START);
  back = vi.spyOn(window.history, 'back');
});
afterEach(() => {
  back.mockRestore();
  window.history.replaceState(null, '', '/');
});

describe('useCaseRoute', () => {
  it.each([
    ['', null],
    ['#proyectos', null],
    ['#/proyectos/', null],
    ['#/proyectos/nada', null],
    ['#/otra/yolo', null],
    ['#/proyectos/pets', null],
    ['#/proyectos/laboratorio', null],
    ['#/proyectos/yolo', 'yolo'],
    ['#/proyectos/iris-ml', 'iris-ml'],
  ])('opened at "%s", the case is %s', (to, slug) => {
    window.history.replaceState(null, '', START + to);
    expect(renderHook(() => useCaseRoute()).result.current.slug).toBe(slug);
  });

  it('follows the URL: a link opens the case, and the back button closes it', async () => {
    const { result } = renderHook(() => useCaseRoute());
    await follow('#/proyectos/yolo');
    expect(result.current.slug).toBe('yolo');
    await goBack();
    expect(result.current.slug).toBeNull();
    await follow('#contacto');
    expect(result.current.slug).toBeNull();
  });

  it('closes a case opened from the page by going back, once however many times it is asked', async () => {
    const { result } = renderHook(() => useCaseRoute());
    await follow('#/proyectos/yolo');
    act(() => {
      result.current.close();
      result.current.close();
    });
    await waitFor(() => expect(result.current.slug).toBeNull());
    await settle();
    expect(back).toHaveBeenCalledTimes(1);
    expect(window.location.pathname + window.location.search + hash()).toBe(START);
    // And it can be opened and closed again.
    await follow('#/proyectos/iris-ml');
    act(() => result.current.close());
    await waitFor(() => expect(result.current.slug).toBeNull());
    expect(back).toHaveBeenCalledTimes(2);
  });

  it('after the forward button it also closes by going back', async () => {
    const { result } = renderHook(() => useCaseRoute());
    await follow('#/proyectos/yolo');
    await goBack();
    await act(async () => {
      const changed = new Promise((done) => window.addEventListener('hashchange', done, { once: true }));
      window.history.forward();
      await changed;
    });
    expect(result.current.slug).toBe('yolo');
    act(() => result.current.close());
    await waitFor(() => expect(result.current.slug).toBeNull());
    expect(hash()).toBe('');
  });

  it.each([false, true])('closes a case opened by its address without leaving the site (StrictMode: %s)', async (isStrict) => {
    window.history.replaceState({ own: 1 }, '', `${START}#/proyectos/yolo`);
    const entries = window.history.length;
    const { result } = renderHook(() => useCaseRoute(), { wrapper: isStrict ? StrictMode : undefined });
    act(() => result.current.close());
    expect(result.current.slug).toBeNull();
    await settle();
    expect(back).not.toHaveBeenCalled();
    expect(window.history.length).toBe(entries);
    expect(window.location.search + hash()).toBe('?lang=es#proyectos');
    // What others keep in the entry stays.
    expect(window.history.state).toMatchObject({ own: 1 });
  });

  it('a case opened by its address stays so when the page comes back to it', async () => {
    window.history.replaceState(null, '', `${START}#/proyectos/yolo`);
    const { result } = renderHook(() => useCaseRoute());
    await follow('#contacto');
    expect(result.current.slug).toBeNull();
    await goBack();
    expect(result.current.slug).toBe('yolo');
    act(() => result.current.close());
    await settle();
    expect(back).toHaveBeenCalledTimes(1);
    expect(hash()).toBe('#proyectos');
  });

  it('from one case to another, closing goes to the page and not to the first one', async () => {
    const { result } = renderHook(() => useCaseRoute());
    await follow('#/proyectos/yolo');
    await follow('#/proyectos/iris-ml');
    expect(result.current.slug).toBe('iris-ml');
    act(() => result.current.close());
    expect(result.current.slug).toBeNull();
    expect(back).not.toHaveBeenCalled();
    expect(hash()).toBe('#proyectos');
  });

  it('follows the back and forward buttons also when they only fire popstate', () => {
    const { result } = renderHook(() => useCaseRoute());
    // What Chromium does between entries with another `?lang=`.
    const travel = (to) => act(() => {
      window.history.replaceState(null, '', to);
      window.dispatchEvent(new PopStateEvent('popstate'));
    });
    travel(`${START}#/proyectos/yolo`);
    expect(result.current.slug).toBe('yolo');
    travel('/PortFolio/?lang=en');
    expect(result.current.slug).toBeNull();
  });

  // Two entries can have the same address: what counts is which one the case was opened from.
  it('knows whether the page has gone somewhere else, or back to where the case was opened', async () => {
    const { result } = renderHook(() => useCaseRoute());
    const hasLeft = () => result.current.hasLeftRef.current;
    await follow('#contacto');
    await follow('#/proyectos/yolo');
    await goBack();
    expect([hash(), hasLeft()]).toEqual(['#contacto', false]);
    await follow('#/proyectos/yolo');
    await follow('#contacto');
    expect([hash(), hasLeft()]).toEqual(['#contacto', true]);
    // To the case again, with nowhere gone yet, and out of it by its own button.
    await goBack();
    expect([result.current.slug, hasLeft()]).toEqual(['yolo', false]);
    act(() => result.current.close());
    await waitFor(() => expect(result.current.slug).toBeNull());
    expect([hash(), hasLeft()]).toEqual(['#contacto', false]);
  });

  it('knows the page where a case was opened also after a link to the address that is already there', async () => {
    const { result } = renderHook(() => useCaseRoute());
    await follow('#contacto');
    // What the browser does with such a link: another entry in the place of that one, and not every one says so.
    window.history.replaceState(null, '');
    const link = document.body.appendChild(document.createElement('a'));
    link.href = '#/proyectos/yolo';
    await act(async () => {
      const changed = new Promise((done) => window.addEventListener('hashchange', done, { once: true }));
      link.click();
      await changed;
    });
    link.remove();
    expect(result.current.slug).toBe('yolo');
    await goBack();
    expect([hash(), result.current.hasLeftRef.current]).toEqual(['#contacto', false]);
  });

  it('a case opened by its address is left for a section, and not when it is closed', async () => {
    window.history.replaceState(null, '', `${START}#/proyectos/yolo`);
    const { result } = renderHook(() => useCaseRoute());
    await follow('#contacto');
    expect(result.current.hasLeftRef.current).toBe(true);
    await goBack();
    act(() => result.current.close());
    expect(result.current.hasLeftRef.current).toBe(false);
  });

  it('asked to close with no case open, it does nothing', async () => {
    const { result } = renderHook(() => useCaseRoute());
    act(() => result.current.close());
    await settle();
    expect(back).not.toHaveBeenCalled();
    expect(hash()).toBe('');
  });

  it.each([
    ['a plain click', {}, 'manual'],
    ['Ctrl', { ctrlKey: true }, 'auto'],
    ['Shift', { shiftKey: true }, 'auto'],
  ])('%s on a link of a case: who opened it, and the scroll of the page\'s entry', async (_, keys, restoration) => {
    window.history.scrollRestoration = 'auto';
    const { result } = renderHook(() => useCaseRoute());
    const link = document.body.appendChild(document.createElement('a'));
    link.href = '#/proyectos/yolo';
    const click = new MouseEvent('click', { bubbles: true, cancelable: true, ...keys });
    act(() => void link.dispatchEvent(click));
    expect(window.history.scrollRestoration ?? 'auto').toBe(restoration);
    expect(result.current.openersRef.current.get('yolo')).toBe(restoration === 'manual' ? link : undefined);
    link.remove();
    if (restoration === 'manual') await waitFor(() => expect(window.history.scrollRestoration).toBe('auto'));
  });

  it('stops listening when unmounted', async () => {
    const { result, unmount } = renderHook(() => useCaseRoute());
    unmount();
    await follow('#/proyectos/yolo');
    expect(result.current.slug).toBeNull();
    expect(window.history.state ?? null).toBeNull();
  });
});
