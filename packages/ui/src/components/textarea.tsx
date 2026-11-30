import * as React from 'react';
import { cn } from '../lib/cn';

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  invalid?: boolean;
}

/**
 * Multi-line text input for care notes, operational logs, and instructions.
 */
export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, invalid = false, rows = 3, ...props }, ref) => {
    return (
      <textarea
        ref={ref}
        rows={rows}
        aria-invalid={invalid || undefined}
        className={cn(
          'w-full min-h-[96px] px-gutter-md py-gutter-sm rounded-md bg-surface border font-body text-body-md text-on-surface placeholder:text-outline',
          'transition-colors duration-state-change ease-state-change',
          'focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary',
          'disabled:cursor-not-allowed disabled:bg-surface-container-high disabled:text-outline',
          invalid ? 'border-error focus:ring-error focus:border-error' : 'border-outline-variant',
          className,
        )}
        {...props}
      />
    );
  },
);

Textarea.displayName = 'Textarea';
