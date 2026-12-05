/**
 * Rich-text tags for t.rich(): <accent>word</accent> in a title is set in the accent serif.
 * Usage: t.rich('password.title', accentTags)
 */
export const accentTags = {
  accent: (chunks) => <span className="auth-accent">{chunks}</span>,
};
