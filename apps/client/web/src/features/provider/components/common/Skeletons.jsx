import { Skeleton } from '@/components/ui/Skeleton';
import { cn } from '@/lib/utils/cn';

/** Loading placeholders shaped like the content they stand for (no layout jump when data arrives). */
export function ListSkeleton({ rows = 3, className }) {
  return (
    <div className={cn('flex flex-col gap-3', className)}>
      {Array.from({ length: rows }, (_, index) => (
        <Skeleton key={index} className="h-24 w-full rounded-2xl" />
      ))}
    </div>
  );
}

export function PageSkeleton() {
  return (
    <div className="flex flex-col gap-6" aria-busy="true">
      <Skeleton className="h-9 w-56" />
      <Skeleton className="h-28 w-full rounded-2xl" />
      <ListSkeleton rows={3} />
    </div>
  );
}
