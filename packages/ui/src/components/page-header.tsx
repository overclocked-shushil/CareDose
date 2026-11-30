import * as React from 'react';
import { cn } from '../lib/cn';

export interface PageHeaderProps {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: React.ReactNode;
  className?: string;
}

/**
 * Consistent responsive page header using CareDose headline and tabular-nums metadata styling.
 */
export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
  className,
}: PageHeaderProps): React.ReactElement {
  return (
    <header
      className={cn(
        'flex flex-col sm:flex-row sm:items-end sm:justify-between gap-gutter-md',
        className,
      )}
    >
      <div className="flex flex-col gap-gutter-xs">
        {eyebrow ? (
          <p className="font-label text-label-md text-on-surface-variant tabular-nums">{eyebrow}</p>
        ) : null}
        <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface text-balance">
          {title}
        </h1>
        {description ? (
          <p className="font-body text-body-md text-on-surface-variant text-pretty">
            {description}
          </p>
        ) : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-gutter-sm">{actions}</div> : null}
    </header>
  );
}
