import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../lib/cn';

const iconButtonVariants = cva(
  [
    'inline-flex items-center justify-center rounded-md shrink-0',
    'transition-colors duration-state-change ease-state-change',
    'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
    'disabled:pointer-events-none disabled:bg-surface-container-high disabled:text-outline',
  ].join(' '),
  {
    variants: {
      variant: {
        primary: 'bg-primary text-on-primary hover:bg-primary-container',
        secondary: 'bg-secondary-container text-on-secondary-container hover:bg-surface-variant',
        outline:
          'bg-surface-container-lowest text-on-surface border border-outline-variant hover:bg-surface-container-low',
        ghost: 'bg-transparent text-on-surface-variant hover:bg-surface-container-low',
      },
      size: {
        default: 'min-h-[48px] min-w-[48px] p-gutter-sm',
        compact: 'min-h-[44px] min-w-[44px] p-gutter-xs',
      },
    },
    defaultVariants: {
      variant: 'outline',
      size: 'default',
    },
  },
);

export interface IconButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof iconButtonVariants> {
  /** Required accessible label for screen readers */
  'aria-label': string;
}

/**
 * Accessible icon-only button preserving >=48px touch targets on mobile.
 */
export const IconButton = React.forwardRef<HTMLButtonElement, IconButtonProps>(
  ({ className, variant, size, type = 'button', children, ...props }, ref) => {
    return (
      <button
        ref={ref}
        type={type}
        className={cn(iconButtonVariants({ variant, size }), className)}
        {...props}
      >
        <span className="inline-flex items-center justify-center" aria-hidden="true">
          {children}
        </span>
      </button>
    );
  },
);

IconButton.displayName = 'IconButton';
