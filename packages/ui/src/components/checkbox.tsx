'use client';

import * as React from 'react';
import * as CheckboxPrimitive from '@radix-ui/react-checkbox';
import { Check } from 'lucide-react';
import { cn } from '../lib/cn';

export interface CheckboxProps
  extends React.ComponentPropsWithoutRef<typeof CheckboxPrimitive.Root> {
  label?: string;
  description?: string;
}

/**
 * Accessible Checkbox with optional card-friendly label and description.
 */
export const Checkbox = React.forwardRef<
  React.ElementRef<typeof CheckboxPrimitive.Root>,
  CheckboxProps
>(({ className, id, label, description, ...props }, ref) => {
  const generatedId = React.useId();
  const controlId = id ?? generatedId;

  const box = (
    <CheckboxPrimitive.Root
      ref={ref}
      id={controlId}
      className={cn(
        'peer h-5 w-5 shrink-0 rounded-sm border border-outline bg-surface text-on-primary',
        'transition-colors duration-state-change ease-state-change',
        'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
        'data-[state=checked]:bg-primary data-[state=checked]:border-primary',
        'disabled:cursor-not-allowed disabled:opacity-50',
        className,
      )}
      {...props}
    >
      <CheckboxPrimitive.Indicator className="flex items-center justify-center text-current">
        <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden="true" />
      </CheckboxPrimitive.Indicator>
    </CheckboxPrimitive.Root>
  );

  if (!label) {
    return box;
  }

  return (
    <label
      htmlFor={controlId}
      className="min-h-[48px] flex items-start gap-gutter-md rounded-md bg-surface-container-low border border-outline-variant p-gutter-lg cursor-pointer"
    >
      <span className="pt-0.5">{box}</span>
      <span className="flex flex-col gap-gutter-xs">
        <span className="font-label text-label-md text-on-surface">{label}</span>
        {description ? (
          <span className="font-body text-body-sm text-on-surface-variant">{description}</span>
        ) : null}
      </span>
    </label>
  );
});

Checkbox.displayName = CheckboxPrimitive.Root.displayName;
