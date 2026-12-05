// Keep the bootstrap self-contained: the same function runs in the initial HTML and on the client.
export const THEME_STORAGE_KEY = 'tabibi-theme';
export const THEME_MEDIA_QUERY = '(prefers-color-scheme: dark)';
export function initializeTheme(preference) {
  const valid = value => value === 'light' || value === 'dark' || value === 'system';
  let theme = preference;
  if (!valid(theme)) {
    try { theme = window.localStorage.getItem('tabibi-theme'); } catch { /* storage may be unavailable */ }
  }
  if (!valid(theme)) theme = 'system';
  const systemTheme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  const resolvedTheme = theme === 'system' ? systemTheme : theme;
  // CSS owns color-scheme; preserve the existing data-theme contract.
  document.documentElement.setAttribute('data-theme', resolvedTheme);
  return { theme, resolvedTheme, systemTheme };
}
export const themeBootstrap = `(${initializeTheme.toString()})();`;
