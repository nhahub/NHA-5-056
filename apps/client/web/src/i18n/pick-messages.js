/**
 * Only the namespaces a segment needs go to the browser (next-intl serializes messages into the page).
 * Nested NextIntlClientProvider replaces, not merges, so each layout passes the full set it needs.
 */
export function pickMessages(messages, namespaces) {
  return Object.fromEntries(namespaces.map((namespace) => {
    if (!Object.hasOwn(messages, namespace)) throw new Error(`Missing locale message namespace: ${namespace}`);
    return [namespace, messages[namespace]];
  }));
}
