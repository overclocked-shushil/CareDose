import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../lib/cn';

export const buttonVariants = cva(
  [
    'inline-flex items-center justify-center gap-gutter-sm rounded-md font-label',
    'transition-colors duration-state-change ease-state-change',
    'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
    'disabled:pointer-events-none disabled:bg-surface-container-high disabled:text-outline',
    'active:scale-[0.99]',
  ].join(' '),
  {
    variants: {
      variant: {
        primary:
          'bg-primary text-on-primary hover:bg-primary-container dark:hover:text-on-primary-container',
        secondary: 'bg-secondary-container text-on-secondary-container hover:bg-surface-variant',
        outline:
          'bg-surface-container-lowest text-on-surface border border-outline-variant hover:bg-surface-container-low',
        ghost: 'bg-transparent text-on-surface-variant hover:bg-surface-container-low',
        destructive:
          'bg-error-container text-on-error-container hover:bg-error hover:text-on-error',
      },
      size: {
        default: 'min-h-[48px] px-gutter-xl py-gutter-sm text-label-lg',
        compact: 'min-h-[44px] px-gutter-lg py-gutter-xs text-label-md',
        lg: 'min-h-[52px] px-gutter-xl py-gutter-md text-label-lg',
      },
      fullWidth: {
        true: 'w-full',
        false: '',
      },
    },
    defaultVariants: {
      variant: 'primary',
      size: 'default',
      fullWidth: false,
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  leadingIcon?: React.ReactNode;
  trailingIcon?: React.ReactNode;
  loading?: boolean;
}

/**
 * Primary CareDose action button with >=48px touch target by default and Warm Clinical Clarity tokens.
 */
export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant,
      size,
      fullWidth,
      leadingIcon,
      trailingIcon,
      loading = false,
      disabled,
      type = 'button',
      children,
      ...props
    },
    ref,
  ) => {
    return (
      <button
        ref={ref}
        type={type}
        disabled={disabled || loading}
        aria-busy={loading || undefined}
        className={cn(buttonVariants({ variant, size, fullWidth }), className)}
        {...props}
      >
        {leadingIcon ? (
          <span className="inline-flex shrink-0 items-center" aria-hidden="true">
            {leadingIcon}
          </span>
        ) : null}
        <span>{children}</span>
        {trailingIcon ? (
          <span className="inline-flex shrink-0 items-center" aria-hidden="true">
            {trailingIcon}
          </span>
        ) : null}
      </button>
    );
  },
);

Button.displayName = 'Button';
