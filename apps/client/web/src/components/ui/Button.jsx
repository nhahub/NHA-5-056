import { cva } from 'class-variance-authority';
import { cn } from '@/lib/utils/cn';
import { Spinner } from './Spinner';
import { tokens } from './tokens';

export const buttonVariants = cva(
  [
    'relative inline-flex select-none items-center justify-center gap-2 whitespace-nowrap',
    'transition-[background-color,color,border-color,box-shadow] duration-150 ease-out',
    'disabled:pointer-events-none disabled:opacity-50',
    tokens.focusRing,
  ],
  {
    variants: {
      variant: {
        primary: tokens.primaryButton,
        ink: tokens.inkButton,
        secondary: cn(tokens.secondaryButton, 'shadow-xs'),
        ghost: tokens.ghostButton,
      },
      size: {
        lg: 'h-11 w-full rounded-lg px-4 text-base font-semibold',
        md: 'h-10 rounded-lg px-3.5 text-sm font-semibold',
        sm: 'h-9 rounded-lg px-3 text-sm font-medium',
        icon: 'size-9 rounded-lg',
      },
    },
    defaultVariants: { variant: 'primary', size: 'lg' },
  },
);

export function Button({
  className,
  variant,
  size,
  loading = false,
  disabled,
  type = 'button',
  children,
  ...props
}) {
  return (
    <button
      type={type}
      className={cn(buttonVariants({ variant, size }), className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      <span className={cn('inline-flex items-center gap-2', loading && 'invisible')}>{children}</span>
      {loading ? (
        <span className="absolute inset-0 flex items-center justify-center">
          <Spinner />
        </span>
      ) : null}
    </button>
  );
}

/** Brand text link for inline secondary actions. */
export const textLink = cn(
  'rounded-md font-semibold underline-offset-4 hover:underline disabled:opacity-50',
  tokens.textBrand,
  tokens.focusRing,
);

/** Strong ink link, as used in auth footers ("Join us", "Forgot password?"). */
export const inkLink = cn(
  'rounded-md font-semibold underline-offset-4 transition-colors hover:underline disabled:opacity-50',
  tokens.inkLink,
  tokens.focusRing,
);
