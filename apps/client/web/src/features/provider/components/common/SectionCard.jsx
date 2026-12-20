import { tokens } from '@/components/ui/tokens';
import { cn } from '@/lib/utils/cn';

/** Bordered panel with an optional heading row. `as` lets it be a section or an aside. */
export function SectionCard({ as: Tag = 'section', title, titleId, meta, action, children, className, bodyClassName }) {
  return (
    <Tag
      aria-labelledby={title && titleId ? titleId : undefined}
      className={cn('rounded-2xl border', tokens.surface, tokens.border, className)}
    >
      {title ? (
        <div className={cn('flex items-center justify-between gap-3 border-b px-4 py-3.5 sm:px-5', tokens.border)}>
          <div className="flex min-w-0 items-center gap-2">
            <h2 id={titleId} className={cn('truncate text-base leading-6 font-semibold', tokens.text)}>
              {title}
            </h2>
            {meta}
          </div>
          {action}
        </div>
      ) : null}
      <div className={cn('p-4 sm:p-5', bodyClassName)}>{children}</div>
    </Tag>
  );
}
