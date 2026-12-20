import { Skeleton } from '@/components/ui/Skeleton';

/** Same footprint as a step, so nothing jumps when the real content arrives. */
export function StepSkeleton() {
  return (
    <div className="flex flex-col items-center">
      <Skeleton className="mb-6 size-12 rounded-[10px]" />
      <Skeleton className="h-9 w-2/3" />
      <Skeleton className="mt-3 h-5 w-full" />
      <div className="mt-8 flex w-full flex-col gap-5">
        <Skeleton className="h-11 w-full rounded-lg" />
        <Skeleton className="h-11 w-full rounded-lg" />
      </div>
    </div>
  );
}
