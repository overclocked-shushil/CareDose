'use client';

import * as React from 'react';
import * as RadioGroupPrimitive from '@radix-ui/react-radio-group';
import { cn } from '../lib/cn';

export const RadioGroup = React.forwardRef<
  React.ElementRef<typeof RadioGroupPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof RadioGroupPrimitive.Root>
>(({ className, ...props }, ref) => (
  <RadioGroupPrimitive.Root ref={ref} className={cn('grid gap-gutter-sm', className)} {...props} />
));
RadioGroup.displayName = RadioGroupPrimitive.Root.displayName;

export interface RadioGroupItemProps
  extends React.ComponentPropsWithoutRef<typeof RadioGroupPrimitive.Item> {
  label?: string;
  description?: string;
}

export const RadioGroupItem = React.forwardRef<
  React.ElementRef<typeof RadioGroupPrimitive.Item>,
  RadioGroupItemProps
>(({ className, id, label, description, ...props }, ref) => {
  const generatedId = React.useId();
  const controlId = id ?? generatedId;

  const radio = (
    <RadioGroupPrimitive.Item
      ref={ref}
      id={controlId}
      className={cn(
        'h-5 w-5 shrink-0 rounded-full border border-outline bg-surface text-primary',
        'transition-colors duration-state-change ease-state-change',
        'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
        'data-[state=checked]:border-primary',
        'disabled:cursor-not-allowed disabled:opacity-50',
        className,
      )}
      {...props}
    >
      <RadioGroupPrimitive.Indicator className="flex items-center justify-center">
        <span className="h-2.5 w-2.5 rounded-full bg-primary" />
      </RadioGroupPrimitive.Indicator>
    </RadioGroupPrimitive.Item>
  );

  if (!label) {
    return radio;
  }

  return (
    <label
      htmlFor={controlId}
      className="min-h-[48px] flex items-start gap-gutter-md rounded-md bg-surface-container-low border border-outline-variant p-gutter-md cursor-pointer"
    >
      <span className="pt-0.5">{radio}</span>
      <span className="flex flex-col gap-gutter-xs">
        <span className="font-label text-label-md text-on-surface">{label}</span>
        {description ? (
          <span className="font-body text-body-sm text-on-surface-variant">{description}</span>
        ) : null}
      </span>
    </label>
  );
});
RadioGroupItem.displayName = RadioGroupPrimitive.Item.displayName;
