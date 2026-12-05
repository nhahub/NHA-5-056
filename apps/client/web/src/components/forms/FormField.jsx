import { cn } from '@/lib/utils/cn';
import { tokens } from '@/components/ui/tokens';

/**
 * Form Field Wrapper Component
 * Provides consistent field layout with label, error, and hint
 * 
 * Props:
 * - label: Field label
 * - error: Error message
 * - hint: Hint/helper text
 * - required: Whether field is required
 * - disabled: Whether field is disabled
 * - children: Input element
 */
export function FormField({ label, error, hint, required, disabled, children }) {
  return (
    <div className="space-y-2">
      {label && (
        <label className={cn(
          'block text-sm font-semibold',
          disabled ? tokens.textMuted : tokens.text
        )}>
          {label}
          {required && <span className="text-red-500 ml-1">*</span>}
        </label>
      )}
      
      {children}
      
      {hint && !error && (
        <p className={cn('text-xs', tokens.textMuted)}>
          {hint}
        </p>
      )}
      
      {error && (
        <p className="text-xs text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}
