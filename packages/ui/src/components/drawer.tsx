'use client';

import * as React from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { cn } from '../lib/cn';

export const Drawer = DialogPrimitive.Root;
export const DrawerTrigger = DialogPrimitive.Trigger;
export const DrawerClose = DialogPrimitive.Close;

export interface DrawerContentProps
  extends React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content> {
  side?: 'left' | 'right' | 'bottom';
  closeLabel?: string;
}

const SIDE_CLASSES: Record<NonNullable<DrawerContentProps['side']>, string> = {
  left: 'inset-y-0 left-0 h-full w-72 max-w-[85vw] border-r rounded-r-lg',
  right: 'inset-y-0 right-0 h-full w-80 max-w-[90vw] border-l rounded-l-lg',
  bottom: 'inset-x-0 bottom-0 w-full max-h-[85vh] border-t rounded-t-xl',
};

/**
 * Accessible slide-over Drawer for responsive navigation and focused mobile detail panels.
 */
export const DrawerContent = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Content>,
  DrawerContentProps
>(({ className, side = 'left', closeLabel = 'Close drawer', children, ...props }, ref) => (
  <DialogPrimitive.Portal>
    <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-inverse-surface/45 transition-opacity duration-surface-enter ease-surface-enter" />
    <DialogPrimitive.Content
      ref={ref}
      className={cn(
        'fixed z-50 bg-surface-container-low border-outline-variant p-gutter-xl text-on-surface flex flex-col gap-gutter-lg overflow-y-auto',
        'transition-transform duration-surface-enter ease-surface-enter focus:outline-none',
        SIDE_CLASSES[side],
        className,
      )}
      {...props}
    >
      <div className="flex justify-end">
        <DialogPrimitive.Close
          aria-label={closeLabel}
          className="inline-flex min-h-[48px] min-w-[48px] items-center justify-center rounded-md text-on-surface-variant hover:bg-surface-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </DialogPrimitive.Close>
      </div>
      {children}
    </DialogPrimitive.Content>
  </DialogPrimitive.Portal>
));
DrawerContent.displayName = 'DrawerContent';

export const DrawerTitle = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Title>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Title>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Title
    ref={ref}
    className={cn('font-headline text-title-lg text-on-surface', className)}
    {...props}
  />
));
DrawerTitle.displayName = 'DrawerTitle';

export const DrawerDescription = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Description>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Description>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Description
    ref={ref}
    className={cn('font-body text-body-sm text-on-surface-variant', className)}
    {...props}
  />
));
DrawerDescription.displayName = 'DrawerDescription';
