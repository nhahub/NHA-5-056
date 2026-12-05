import { LoaderCircle } from 'lucide-react';
import { cn } from '@/lib/utils/cn';

export function Spinner({ className, label }) {
  return (
    <span role={label ? 'status' : undefined} className={cn('inline-flex items-center gap-2', className)}>
      <LoaderCircle aria-hidden="true" className="size-5 animate-spin motion-reduce:animate-none" strokeWidth={1.75} />
      {label ? <span className="sr-only">{label}</span> : null}
    </span>
  );
}
