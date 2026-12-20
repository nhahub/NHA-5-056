/**
 * The small Markdown subset the assistant writes: paragraphs, bullet/numbered lists, **bold**, `code` and links.
 * Output is plain data; the widget renders it with React elements, never innerHTML.
 *   block:  { type: 'paragraph', lines } | { type: 'list', ordered, items }
 *   inline: { type: 'text' | 'code' | 'bold', text } | { type: 'link', text, href }
 */
const LIST_ITEM = /^\s*(?:[-*•]|\d+[.)])\s+(.*)$/;
const ORDERED = /^\s*\d+[.)]\s+/;

export function parseBlocks(source) {
  const lines = String(source || '').replace(/\r\n?/g, '\n').split('\n');
  const blocks = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (LIST_ITEM.test(line)) {
      const ordered = ORDERED.test(line);
      const items = [];
      while (i < lines.length && LIST_ITEM.test(lines[i]) && ORDERED.test(lines[i]) === ordered) {
        items.push(LIST_ITEM.exec(lines[i])[1]);
        i += 1;
      }
      blocks.push({ type: 'list', ordered, items });
      continue;
    }
    if (line.trim() === '' || /^\s*```/.test(line)) {
      i += 1;
      continue;
    }
    const paragraph = [];
    while (i < lines.length && lines[i].trim() !== '' && !LIST_ITEM.test(lines[i]) && !/^\s*```/.test(lines[i])) {
      paragraph.push(lines[i].replace(/^\s*#{1,6}\s+/, ''));
      i += 1;
    }
    blocks.push({ type: 'paragraph', lines: paragraph });
  }
  return blocks;
}

const INLINE_RE = /`([^`\n]+)`|\*\*([^*\n]+)\*\*|\[([^\]\n]+)\]\(((?:https?:\/\/|mailto:|tel:)[^\s)]+)\)/g;

export function parseInline(value) {
  const text = String(value);
  const out = [];
  let last = 0;
  for (const m of text.matchAll(INLINE_RE)) {
    const index = m.index ?? 0;
    if (index > last) out.push({ type: 'text', text: text.slice(last, index) });
    if (m[1] !== undefined) out.push({ type: 'code', text: m[1] });
    else if (m[2] !== undefined) out.push({ type: 'bold', text: m[2] });
    else out.push({ type: 'link', text: m[3], href: m[4] });
    last = index + m[0].length;
  }
  if (last < text.length) {
    const rest = text.slice(last);
    const open = rest.indexOf('**');
    // An answer still being written (or a stopped one) can end inside **bold**: show it bold, never the stars
    if (open < 0) out.push({ type: 'text', text: rest });
    else {
      if (open > 0) out.push({ type: 'text', text: rest.slice(0, open) });
      const tail = rest.slice(open + 2).replace(/\*+$/, '');
      if (tail) out.push({ type: 'bold', text: tail });
    }
  }
  return out;
}
