import * as React from 'react';
import { AlertCircle } from 'lucide-react';
import { cn } from '../lib/cn';

export interface ErrorStateProps {
  title: string;
  description: string;
  action?: React.ReactNode;
  className?: string;
}

/**
 * Plain-language error state with semantic error-container contrast and optional recovery action.
 */
export function ErrorState({
  title,
  description,
  action,
  className,
}: ErrorStateProps): React.ReactElement {
  return (
    <section
      role="alert"
      className={cn(
        'rounded-lg bg-error-container text-on-error-container border border-error/30 p-gutter-xl flex flex-col sm:flex-row sm:items-center sm:justify-between gap-gutter-md',
        className,
      )}
    >
      <div className="flex items-start gap-gutter-md">
        <AlertCircle className="w-6 h-6 shrink-0 mt-0.5" aria-hidden="true" />
        <div className="flex flex-col gap-gutter-xs">
          <h3 className="font-title text-title-md">{title}</h3>
          <p className="font-body text-body-sm">{description}</p>
        </div>
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </section>
  );
}
