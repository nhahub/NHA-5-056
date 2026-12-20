'use client';

import { memo, useMemo } from 'react';
import { parseBlocks, parseInline } from '../../lib/markdown';
import s from './Panel.styles';

function Inlines({ text }) {
  return parseInline(text).map((node, i) => {
    if (node.type === 'code') return <code key={i}>{node.text}</code>;
    if (node.type === 'bold') return <strong key={i}>{node.text}</strong>;
    if (node.type === 'link') {
      const external = /^https?:/.test(node.href);
      return (
        <a key={i} href={node.href} {...(external ? { target: '_blank', rel: 'noopener noreferrer nofollow' } : {})}>
          {node.text}
        </a>
      );
    }
    return <span key={i}>{node.text}</span>;
  });
}

/** The answer's text: a small Markdown subset rendered with React elements (never innerHTML). */
export const Markdown = memo(function Markdown({ source }) {
  const blocks = useMemo(() => parseBlocks(source), [source]);
  return (
    <div className={s.md}>
      {blocks.map((block, i) => {
        if (block.type === 'list') {
          const Tag = block.ordered ? 'ol' : 'ul';
          return (
            <Tag key={i}>
              {block.items.map((item, j) => (
                <li key={j}>
                  <Inlines text={item} />
                </li>
              ))}
            </Tag>
          );
        }
        return (
          <p key={i}>
            {block.lines.map((line, j) => (
              <span key={j}>
                {j > 0 && <br />}
                <Inlines text={line} />
              </span>
            ))}
          </p>
        );
      })}
    </div>
  );
});
