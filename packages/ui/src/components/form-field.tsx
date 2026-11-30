import * as React from 'react';
import { cn } from '../lib/cn';

export interface FormFieldProps {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  required?: boolean;
  children: React.ReactNode;
  className?: string;
}

/**
 * Accessible field wrapper linking label, hint, and error message to a form control.
 */
export function FormField({
  id,
  label,
  hint,
  error,
  required = false,
  children,
  className,
}: FormFieldProps): React.ReactElement {
  return (
    <div className={cn('flex flex-col gap-gutter-xs', className)}>
      <label htmlFor={id} className="font-label text-label-md text-on-surface">
        {label}
        {required ? (
          <span className="text-error ml-1" aria-hidden="true">
            *
          </span>
        ) : null}
      </label>
      {children}
      {error ? (
        <p id={`${id}-error`} role="alert" className="font-body text-body-sm text-error">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="font-body text-body-sm text-on-surface-variant">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
