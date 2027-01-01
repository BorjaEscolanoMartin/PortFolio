// src/components/work/CaseDialog.jsx
import { useEffect, useRef, useState } from 'react';
import { projects } from '../../data/projects';
import { captureSizes, workStops } from '../../data/work';
import { localize } from '../../i18n/localize';
import { useLanguage } from '../../i18n/useLanguage';
import { panelLinkOf, stopIndexOf, windowOf } from './caseWindow';
import { lockScroll } from './scrollLock';
import { stopOfHash } from './stopLinks';
import { useCaseRoute } from './useCaseRoute';
import './case.css';

const projectBySlug = new Map(projects.map((project) => [project.slug, project]));
const HEADING_ID = 'case-heading';

/**
 * With the page somewhere else, or with other measures since the case opened, what has the focus may be
 * out of the screen. In the journey, the focus already takes the page to its stop.
 */
function keepInSight(link) {
  if (link.closest('[data-mode="tour"]')) return;
  const { top, bottom } = link.getBoundingClientRect();
  if (bottom <= 0 || top >= window.innerHeight) link.scrollIntoView({ behavior: 'instant', block: 'center' });
}

/** Closes the dialog without the browser giving the focus back, which cannot go to what is inert. */
function closeWithoutFocus(dialog) {
  document.body.toggleAttribute('inert', true);
  dialog.close();
  document.body.toggleAttribute('inert', false);
}

/**
 * The tab key goes on from where the address says: the last place that had the focus. Chromium does it on its
 * own for a section, but not for the address of a project, which is of no element.
 */
function startFromAddress() {
  const { hash } = window.location;
  const target = document.querySelectorAll('[data-tour-stop]')[stopOfHash(hash)] ?? document.getElementById(hash.slice(1));
  if (!target) return;
  const isOwn = target.hasAttribute('tabindex');
  if (!isOwn) target.setAttribute('tabindex', '-1');
  target.focus({ preventScroll: true });
  target.blur();
  if (!isOwn) target.removeAttribute('tabindex');
}

function CaseContent({ slug, onBack }) {
  const { lang, t } = useLanguage();
  const project = projectBySlug.get(slug);
  const title = localize(project.title, lang);
  const links = [
    { text: t.work.demo, href: project.demoUrl },
    { text: t.work.code, href: project.githubUrl },
  ].filter(({ href }) => href);

  return (
    <>
      <div className="case-bar">
        <span className="case-dots" aria-hidden="true">
          <span></span>
          <span></span>
          <span></span>
        </span>
        <span className="case-address">{workStops[stopIndexOf(slug)].address}</span>
        <button type="button" onClick={onBack}>
          {t.work.back}
        </button>
      </div>
      <div className="case-shot">
        <img src={project.image} alt={`${t.projects.screenshotAlt} ${title}`} {...captureSizes[slug]} />
      </div>
      <div className="case-text">
        <p className="case-status" data-status={project.status}>
          {t.projects.status[project.status]}
        </p>
        <h2 id={HEADING_ID}>{title}</h2>
        <p>{localize(project.description, lang)}</p>
        <h3>{t.work.technologies}</h3>
        {/* The role is for Safari, which forgets it in a list without its marks. */}
        <ul role="list">
          {project.technologies.map((tech) => (
            <li key={tech}>{tech}</li>
          ))}
        </ul>
        {links.length > 0 && (
          <p className="case-links">
            {links.map(({ text, href }) => (
              <a key={href} href={href} target="_blank" rel="noopener noreferrer">
                {text}
              </a>
            ))}
          </p>
        )}
        {project.note && <p className="case-note">{localize(project.note, lang)}</p>}
      </div>
    </>
  );
}

/**
 * The case view: a dialog as large as the screen with what projects.ts has of a project of the lab. The URL opens and
 * closes it (useCaseRoute.js); caseView.ts, which arrives apart, makes it come out of its window.
 * `showStop` takes the page to a stop, unless its signal is aborted before, and tells when it is there.
 */
export default function CaseDialog({ showStop }) {
  const { slug, close, openersRef, hasLeftRef } = useCaseRoute();
  // What is in it stays until it has gone back to its window.
  const [shown, setShown] = useState(slug);
  const [seen, setSeen] = useState(slug);
  if (slug !== seen) {
    setSeen(slug);
    if (slug !== null) setShown(slug);
  }

  const dialogRef = useRef(null);
  const rootRef = useRef(null);
  /** Opened by its address: the page is still at the top, and not at its project. */
  const isDirectRef = useRef(slug !== null);
  /** The movement, once it has arrived. */
  const makeViewRef = useRef(null);
  const viewRef = useRef(null);
  const loadRef = useRef(null);
  const unlockRef = useRef(null);
  const lastRef = useRef(slug);
  const finishRef = useRef(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    const root = rootRef.current;
    const openers = openersRef.current;
    let isGone = false;
    /** What opened the case, if it is still in the page. */
    const openerOf = (ofSlug) => (openers.get(ofSlug)?.isConnected ? openers.get(ofSlug) : null);

    /** The end of any way out: the page is left as it was, or where it has gone meanwhile. */
    function finish() {
      const hasLeft = hasLeftRef.current;
      if (dialog.open) {
        if (hasLeft) closeWithoutFocus(dialog);
        else dialog.close();
      }
      if (!unlockRef.current) return;
      unlockRef.current();
      unlockRef.current = null;
      if (hasLeft) {
        // The focus would take the journey, and the page with it, back to the project.
        startFromAddress();
        setShown(null);
        return;
      }
      // The browser gives the focus back to what had it, which is not always what opened the case.
      // A capture cannot take it while its window is not there, with the journey at another stop: its name can.
      for (const link of [openerOf(lastRef.current), panelLinkOf(lastRef.current)]) {
        link?.focus({ preventScroll: true });
        if (!link || document.activeElement !== link) continue;
        keepInSight(link);
        break;
      }
      setShown(null);
    }
    finishRef.current = finish;

    loadRef.current = import('./caseView').then(
      ({ caseView }) => {
        if (isGone) return;
        makeViewRef.current = () =>
          caseView(root, {
            from: () => windowOf(lastRef.current),
            // For the keys to scroll the case, unless the focus is already on something in it.
            onOpened: () => {
              if (!root.contains(document.activeElement)) root.focus({ preventScroll: true });
            },
            onClosed: finish,
          });
      },
      // Without it, the case opens and closes at once.
      () => {},
    );

    function onKeyDown(event) {
      if (event.key !== 'Escape' || !dialog.open) return;
      // As a key and before anyone else: Chrome does not let a second `cancel` in a row be cancelled, and the
      // constellation would let go of its technology.
      event.preventDefault();
      event.stopPropagation();
      close();
    }
    // What is not a key, as the gesture to go back.
    function onCancel(event) {
      event.preventDefault();
      close();
    }
    function onClose() {
      // It comes a little later: it may be open again, or have been closed from here.
      if (dialog.open || !unlockRef.current) return;
      viewRef.current?.drop();
      finish();
      close();
    }
    document.addEventListener('keydown', onKeyDown, true);
    dialog.addEventListener('cancel', onCancel);
    dialog.addEventListener('close', onClose);

    return () => {
      isGone = true;
      document.removeEventListener('keydown', onKeyDown, true);
      dialog.removeEventListener('cancel', onCancel);
      dialog.removeEventListener('close', onClose);
      viewRef.current?.destroy();
      viewRef.current = null;
      makeViewRef.current = null;
      if (dialog.open) dialog.close();
      unlockRef.current?.();
      unlockRef.current = null;
    };
  }, [close, openersRef, hasLeftRef]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (slug === null) {
      isDirectRef.current = false;
      if (!unlockRef.current) return undefined;
      if (viewRef.current) viewRef.current.close();
      else finishRef.current();
      return undefined;
    }

    const leaving = new AbortController();
    function open() {
      if (leaving.signal.aborted) return;
      isDirectRef.current = false;
      lastRef.current = slug;
      // Before measuring where it goes: the case takes the room of the scrollbar too.
      unlockRef.current ??= lockScroll();
      if (!dialog.open) {
        // Not for a case that is already open without it: it would hide the case to bring it out.
        viewRef.current ??= makeViewRef.current?.() ?? null;
        dialog.showModal();
      }
      viewRef.current?.open();
    }
    if (isDirectRef.current) Promise.all([showStop(stopIndexOf(slug), leaving.signal), loadRef.current]).then(open);
    else open();
    return () => leaving.abort();
  }, [slug, showStop]);

  return (
    <dialog ref={dialogRef} className="case-dialog" tabIndex={-1} aria-labelledby={HEADING_ID}>
      <article ref={rootRef} className="case" data-case tabIndex={-1}>
        {shown && <CaseContent slug={shown} onBack={close} />}
      </article>
    </dialog>
  );
}
