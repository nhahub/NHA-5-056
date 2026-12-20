import { tokens } from '@/components/ui/tokens';
import { cn } from '@/lib/utils/cn';

const TONES = {
  neutral: { fill: cn(tokens.surfaceAlt, tokens.textSecondary), dot: tokens.dotNeutral },
  brand: { fill: cn(tokens.fillBrandSoft, tokens.textBrand), dot: tokens.dotBrand },
  info: { fill: cn(tokens.fillInfoSoft, tokens.textInfo), dot: tokens.dotInfo },
  success: { fill: cn(tokens.fillSuccessSoft, tokens.textSuccess), dot: tokens.dotSuccess },
  warning: { fill: cn(tokens.fillWarningSoft, tokens.textWarning), dot: tokens.dotWarning },
  error: { fill: cn(tokens.fillErrorSoft, tokens.textError), dot: tokens.dotError },
};

export function StatusBadge({ tone = 'neutral', dot = true, children, className }) {
  const { fill, dot: dotClass } = TONES[tone] ?? TONES.neutral;
  return (
    <span
      className={cn(
        'inline-flex max-w-full items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs leading-5 font-medium whitespace-nowrap',
        fill,
        className,
      )}
    >
      {dot ? <span aria-hidden="true" className={cn('size-1.5 shrink-0 rounded-full', dotClass)} /> : null}
      <span className="truncate">{children}</span>
    </span>
  );
}
