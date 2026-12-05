import { tokens } from '@/components/ui/tokens';
import { cn } from '@/lib/utils/cn';

/** Circular progress (0–100). The number is visible; the ring is decorative. */
export function ProgressRing({ value = 0, size = 56, stroke = 5, label, className }) {
  const clamped = Math.max(0, Math.min(100, value));
  const radius = (size - stroke) / 2;

  return (
    <div
      role="img"
      aria-label={label}
      className={cn('relative shrink-0', className)}
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90 rtl:scale-x-[-1]" aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" strokeWidth={stroke} className={cn('stroke-current', tokens.ringTrack)} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          pathLength={100}
          strokeDasharray="100"
          strokeDashoffset={100 - clamped}
          className={cn('pv-ring stroke-current', tokens.ringValue)}
        />
      </svg>
      <span
        aria-hidden="true"
        className={cn('absolute inset-0 flex items-center justify-center text-sm font-semibold tabular-nums', tokens.text)}
      >
        {clamped}%
      </span>
    </div>
  );
}
