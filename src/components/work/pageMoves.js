// src/components/work/pageMoves.js

/** How many frames in a row the page has to be still. */
const STILL_FRAMES = 5;

/** Calls back once the page has stopped moving; returns the function that stops waiting. */
export function whenStill(cb) {
  let last = NaN;
  let still = 0;
  let frame = requestAnimationFrame(function look() {
    still = window.scrollY === last ? still + 1 : 0;
    last = window.scrollY;
    if (still >= STILL_FRAMES) cb();
    else frame = requestAnimationFrame(look);
  });
  return () => cancelAnimationFrame(frame);
}

/** Up to how many frames a jump insists. */
const LONGEST_JUMP = 60;

/**
 * Makes the links that cross the chapter go to their section at once (plan D7): little by little, the
 * page would pass over every stop. The browser goes on writing the URL and moving the focus.
 */
export function jumpOverChapter(root) {
  const { style } = document.documentElement;
  let stopJump = () => {};

  function jump(target) {
    stopJump();
    const pageBehavior = style.scrollBehavior;
    // For the browser's own jump, which comes after the click.
    style.scrollBehavior = 'auto';
    let still = 0;
    let frames = 0;
    let frame = requestAnimationFrame(function insist() {
      // The browser may still be moving the page little by little, to show the link that has just
      // taken the focus, and that takes the page away from the section.
      const before = window.scrollY;
      target.scrollIntoView({ behavior: 'instant' });
      still = window.scrollY === before ? still + 1 : 0;
      frames += 1;
      if (still >= STILL_FRAMES || frames >= LONGEST_JUMP) stopJump();
      else frame = requestAnimationFrame(insist);
    });
    const listening = new AbortController();
    // The page is the user's again as soon as they move it.
    for (const type of ['wheel', 'touchstart', 'pointerdown', 'keydown']) {
      window.addEventListener(type, () => stopJump(), { passive: true, signal: listening.signal });
    }
    stopJump = () => {
      stopJump = () => {};
      cancelAnimationFrame(frame);
      listening.abort();
      style.scrollBehavior = pageBehavior;
      if (style.length === 0) document.documentElement.removeAttribute('style');
    };
  }

  function onClick(event) {
    if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const link = event.target instanceof Element ? event.target.closest('a[href^="#"]') : null;
    const target = link && document.getElementById(link.hash.slice(1));
    if (!target) return;
    const chapter = root.getBoundingClientRect();
    // From the top of the screen to the top of the section, how much of the chapter there is.
    const [from, to] = [0, target.getBoundingClientRect().top].sort((a, b) => a - b);
    const crossed = Math.min(to, chapter.bottom) - Math.max(from, chapter.top);
    // The chapter's own link always: with the page already there, the browser could be about to take
    // it back to show the link.
    if (crossed <= window.innerHeight && !root.contains(link)) return;
    // Once the journey has heard the click too, and has let go of the page: while it moves it, what
    // `scroll-behavior` says is the journey's, and the jump would leave it written for good.
    window.addEventListener('click', () => jump(target), { once: true, signal: listening.signal });
  }
  const listening = new AbortController();
  document.addEventListener('click', onClick, { signal: listening.signal });

  return () => {
    listening.abort();
    stopJump();
  };
}
