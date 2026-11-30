import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../lib/cn';

const badgeVariants = cva(
  'inline-flex items-center gap-gutter-xs rounded-full font-label shrink-0',
  {
    variants: {
      variant: {
        neutral: 'bg-surface-container text-on-surface-variant border border-outline-variant',
        primary: 'bg-secondary-container text-on-secondary-container',
        success: 'bg-success-container text-on-success-container',
        warning: 'bg-warning-container text-on-warning-container',
        error: 'bg-error-container text-on-error-container',
        tertiary: 'bg-tertiary-container text-on-tertiary-container',
      },
      size: {
        sm: 'min-h-[28px] px-gutter-md py-gutter-xs text-label-sm',
        md: 'min-h-[32px] px-gutter-md py-gutter-xs text-label-md',
      },
    },
    defaultVariants: {
      variant: 'neutral',
      size: 'sm',
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {
  icon?: React.ReactNode;
  dot?: boolean;
}

/**
 * Pill badge for counts, status indicators, and consent verification labels.
 */
export function Badge({
  className,
  variant,
  size,
  icon,
  dot = false,
  children,
  ...props
}: BadgeProps): React.ReactElement {
  return (
    <span className={cn(badgeVariants({ variant, size }), className)} {...props}>
      {dot ? (
        <span className="w-2 h-2 rounded-full bg-current shrink-0" aria-hidden="true" />
      ) : null}
      {icon ? (
        <span className="inline-flex items-center shrink-0" aria-hidden="true">
          {icon}
        </span>
      ) : null}
      <span>{children}</span>
    </span>
  );
}
