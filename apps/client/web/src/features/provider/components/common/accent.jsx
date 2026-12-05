/**
 * Rich-text tags for t.rich(): <accent>word</accent> in a page title is set in the accent serif.
 * Usage: t.rich('home.greeting', { ...accentTags, name })
 */
export const accentTags = {
  accent: (chunks) => <span className="pv-accent">{chunks}</span>,
};
