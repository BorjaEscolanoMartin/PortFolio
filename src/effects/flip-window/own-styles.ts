/** Inline styles that an effect writes on an element of the page, giving back the page's own. */
export interface OwnStyles {
  /** Writes a property, over what the page has. */
  set(property: string, value: string): void;
  /** Gives back what the page had in the properties written; what is no longer the effect's is left as it is. */
  giveBack(): void;
}

/** Writes on `el`, remembering the inline value that the page has in each property. */
export function createOwnStyles({ style }: HTMLElement): OwnStyles {
  /** For each property written, the page's value and the effect's, as the browser reads it back. */
  const written = new Map<string, { value: string; priority: string; own: string }>();
  return {
    set(property, value) {
      const before = written.get(property);
      const current = style.getPropertyValue(property);
      // The first time, or if the page has written since.
      const page = before?.own === current ? before : { value: current, priority: style.getPropertyPriority(property) };
      style.setProperty(property, value);
      written.set(property, { value: page.value, priority: page.priority, own: style.getPropertyValue(property) });
    },
    giveBack() {
      for (const [property, { value, priority, own }] of written) {
        if (style.getPropertyValue(property) !== own) continue;
        if (value === '') style.removeProperty(property);
        else style.setProperty(property, value, priority);
      }
      written.clear();
    },
  };
}
