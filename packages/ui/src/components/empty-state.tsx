import * as React from 'react';
import { Inbox } from 'lucide-react';
import { cn } from '../lib/cn';

export interface EmptyStateProps {
  title: string;
  description: string;
  icon?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}

/**
 * Calm, reassuring empty state for lists, schedules, and filtered tables.
 */
export function EmptyState({
  title,
  description,
  icon,
  action,
  className,
}: EmptyStateProps): React.ReactElement {
  return (
    <section
      className={cn(
        'rounded-lg bg-surface-container-low border border-outline-variant p-gutter-xl text-center flex flex-col items-center gap-gutter-md',
        className,
      )}
    >
      <div
        className="w-12 h-12 rounded-full bg-secondary-container text-on-secondary-container flex items-center justify-center"
        aria-hidden="true"
      >
        {icon ?? <Inbox className="w-6 h-6" />}
      </div>
      <div className="flex flex-col gap-gutter-xs max-w-md">
        <h3 className="font-title text-title-md text-on-surface">{title}</h3>
        <p className="font-body text-body-sm text-on-surface-variant">{description}</p>
      </div>
      {action ? <div className="pt-gutter-xs">{action}</div> : null}
    </section>
  );
}
