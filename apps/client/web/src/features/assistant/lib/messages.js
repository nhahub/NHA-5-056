/**
 * Message-list rules for the assistant store: one entry per message id, in order.
 * Saved history comes first; after it, what exists only on this page (a help-offer line, an answer still streaming).
 */
export function mergeMessages(saved, local) {
  const seen = new Set();
  const merged = [];
  for (const message of [...(saved || []), ...(local || [])]) {
    if (!message?.id || seen.has(message.id)) continue;
    seen.add(message.id);
    merged.push(message);
  }
  return merged;
}

/** Adds a message, or replaces the one with the same id in place (a reply can never show twice). */
export function upsertMessage(messages, message) {
  const index = messages.findIndex((m) => m.id === message.id);
  if (index === -1) return [...messages, message];
  return messages.map((m, i) => (i === index ? message : m));
}
