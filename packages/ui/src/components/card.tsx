import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../lib/cn';

const cardVariants = cva(
  'w-full text-on-surface transition-colors duration-state-change ease-state-change',
  {
    variants: {
      variant: {
        elevated:
          'bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-xl',
        action:
          'bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-xl flex flex-col gap-gutter-lg',
        tonal: 'bg-surface-container-low border border-outline-variant rounded-lg p-gutter-xl',
        interactive:
          'bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-xl hover:border-outline hover:bg-surface-container-low',
        featured: 'bg-primary-container text-on-primary rounded-xl p-gutter-xl',
      },
    },
    defaultVariants: {
      variant: 'elevated',
    },
  },
);

export interface CardProps
  extends React.HTMLAttributes<HTMLElement>,
    VariantProps<typeof cardVariants> {
  as?: 'div' | 'article' | 'section';
}

/**
 * CareDose tonal surface card with subtle 1px outline-variant border and zero heavy shadows.
 */
export function Card({
  as: Component = 'div',
  variant,
  className,
  children,
  ...props
}: CardProps): React.ReactElement {
  return (
    <Component className={cn(cardVariants({ variant }), className)} {...props}>
      {children}
    </Component>
  );
}

export function CardHeader({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>): React.ReactElement {
  return <div className={cn('flex flex-col gap-gutter-sm', className)} {...props} />;
}

export function CardTitle({
  className,
  ...props
}: React.HTMLAttributes<HTMLHeadingElement>): React.ReactElement {
  return <h3 className={cn('font-title text-title-lg text-on-surface', className)} {...props} />;
}

export function CardDescription({
  className,
  ...props
}: React.HTMLAttributes<HTMLParagraphElement>): React.ReactElement {
  return (
    <p className={cn('font-body text-body-md text-on-surface-variant', className)} {...props} />
  );
}

export function CardContent({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>): React.ReactElement {
  return <div className={cn('flex flex-col gap-gutter-sm', className)} {...props} />;
}

export function CardFooter({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>): React.ReactElement {
  return (
    <div
      className={cn(
        'pt-gutter-md border-t border-outline-variant flex items-center justify-end gap-gutter-sm',
        className,
      )}
      {...props}
    />
  );
}
