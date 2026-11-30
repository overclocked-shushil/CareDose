import * as React from 'react';
import { cn } from '../lib/cn';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  invalid?: boolean;
  monospace?: boolean;
}

/**
 * Standard CareDose text input using surface and outline tokens.
 */
export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, invalid = false, monospace = false, type = 'text', ...props }, ref) => {
    return (
      <input
        ref={ref}
        type={type}
        aria-invalid={invalid || undefined}
        className={cn(
          'w-full min-h-[48px] px-gutter-md py-gutter-sm rounded-md bg-surface border text-on-surface placeholder:text-outline',
          'transition-colors duration-state-change ease-state-change',
          'focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary',
          'disabled:cursor-not-allowed disabled:bg-surface-container-high disabled:text-outline',
          monospace ? 'font-mono text-mono-md tabular-nums' : 'font-body text-body-md',
          invalid ? 'border-error focus:ring-error focus:border-error' : 'border-outline-variant',
          className,
        )}
        {...props}
      />
    );
  },
);

Input.displayName = 'Input';
