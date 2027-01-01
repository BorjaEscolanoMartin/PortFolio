/** A way out of the journey: a link to another place of the page, which ends as the browser would leave it. */
export interface TourExit {
  /** The whole address of the link. */
  readonly href: string;
  /** Whether its destination is after the section, or before it. */
  readonly isAfter: boolean;
  /** Puts the page at the destination at once, where the browser does. */
  show(): void;
}

/** The element of an address of the page, as the browser looks for it: as it is written, and decoded. */
function elementOf(id: string): HTMLElement | null {
  const el = document.getElementById(id);
  if (el) return el;
  try {
    return document.getElementById(decodeURIComponent(id));
  } catch {
    // Not a valid code: for the browser neither is it an address.
    return null;
  }
}

/** The link of a click that goes to a place of this same page as the browser does it, or null. */
function linkInPage(event: MouseEvent, selector: string): HTMLAnchorElement | null {
  const { target, button, defaultPrevented, ctrlKey, metaKey, shiftKey, altKey } = event;
  if (defaultPrevented || button !== 0 || ctrlKey || metaKey || shiftKey || altKey || !(target instanceof Element)) return null;
  const link = target.closest<HTMLAnchorElement>(selector);
  if (!link || (link.target && link.target !== '_self')) return null;
  const [page, ...place] = link.href.split('#');
  return place.length > 0 && page === location.href.split('#')[0] ? link : null;
}

/** Whether a click takes the user to another place of the page. To be asked once the page has had its chance to deal with it. */
export const isNavigation = (event: MouseEvent): boolean => linkInPage(event, 'a[href]') !== null;

/** Where a click takes out of a section, or null if it is not for the effect: then it is an ordinary link. */
export function exitOf(event: MouseEvent, section: HTMLElement): TourExit | null {
  const link = linkInPage(event, 'a[data-tour-leave]');
  if (!link) return null;
  const { href, hash } = link;
  // With only the #, an empty name, which is not of any element.
  const id = hash.slice(1);
  const el = elementOf(id);
  if (el ? section.contains(el) : id.toLowerCase() !== 'top') return null;
  return {
    href,
    isAfter: el !== null && (section.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0,
    show() {
      if (el) el.scrollIntoView({ behavior: 'instant', block: 'start' });
      else scrollTo({ top: 0, behavior: 'instant' });
    },
  };
}
