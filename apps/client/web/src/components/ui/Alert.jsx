import { CircleAlert, CircleCheck, Info, TriangleAlert } from 'lucide-react';
import { cn } from '@/lib/utils/cn';
import { tokens } from './tokens';

const TONES = {
  error: { fill: tokens.fillErrorSoft, icon: CircleAlert, iconColor: tokens.textError },
  success: { fill: tokens.fillSuccessSoft, icon: CircleCheck, iconColor: tokens.textSuccess },
  info: { fill: tokens.fillInfoSoft, icon: Info, iconColor: tokens.textInfo },
  warning: { fill: tokens.fillWarningSoft, icon: TriangleAlert, iconColor: tokens.textWarning },
};

export function Alert({ tone = 'info', id, children, action, className }) {
  const { fill, icon: Icon, iconColor } = TONES[tone] ?? TONES.info;
  return (
    <div
      id={id}
      role="status"
      aria-live="polite"
      className={cn('flex items-start gap-3 rounded-lg px-3.5 py-3 text-sm leading-5', fill, className)}
    >
      <Icon aria-hidden="true" className={cn('size-5 shrink-0', iconColor)} strokeWidth={1.75} />
      <div className={cn('min-w-0 flex-1 pt-px', tokens.text)}>
        {children}
        {action ? <div className="mt-1.5">{action}</div> : null}
      </div>
    </div>
  );
}
