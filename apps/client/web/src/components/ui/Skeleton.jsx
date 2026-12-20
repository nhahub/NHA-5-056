import { cn } from '@/lib/utils/cn';
import { tokens } from './tokens';

export function Skeleton({ className }) {
  return (
    <div
      aria-hidden="true"
      className={cn('animate-pulse rounded-[10px] motion-reduce:animate-none', tokens.surfaceAlt, className)}
    />
  );
}
