/**
 * Attribute the page's head script puts on `<html>` so its CSS hides the entry's pieces;
 * the entry removes it when it starts. The inline script cannot import modules, so it
 * repeats this name (see NOTES.md).
 */
export const HERO_INTRO_PENDING_ATTR = 'data-hero-intro-pending';
