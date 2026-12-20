import { tokens } from '@/components/ui/tokens';
import { cn } from '@/lib/utils/cn';

/** An arch outline that draws itself. Used while the session or a step is loading. */
export function ArchLoader({ label, fullScreen = true }) {
  return (
    <div
      role="status"
      className={cn('flex items-center justify-center', fullScreen ? 'min-h-dvh' : 'min-h-[320px]')}
    >
      <svg viewBox="0 0 40 52" className={cn('auth-loader h-14 w-11', tokens.textBrand)} aria-hidden="true">
        <path
          d="M2 50V20a18 18 0 0 1 36 0v30"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          pathLength="100"
        />
      </svg>
      {label ? <span className="sr-only">{label}</span> : null}
    </div>
  );
}
