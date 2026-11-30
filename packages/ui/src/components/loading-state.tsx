import * as React from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '../lib/cn';

export interface LoadingStateProps {
  label?: string;
  rows?: number;
  className?: string;
}

/**
 * Accessible loading state with polite live region and calm skeleton placeholders.
 */
export function LoadingState({
  label = 'Loading information...',
  rows = 3,
  className,
}: LoadingStateProps): React.ReactElement {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        'rounded-lg bg-surface-container-lowest border border-outline-variant p-gutter-xl flex flex-col gap-gutter-md',
        className,
      )}
    >
      <div className="flex items-center gap-gutter-sm text-primary">
        <Loader2 className="w-5 h-5 animate-spin motion-reduce:animate-none" aria-hidden="true" />
        <span className="font-label text-label-md text-on-surface">{label}</span>
      </div>
      <div className="flex flex-col gap-gutter-sm" aria-hidden="true">
        {Array.from({ length: rows }).map((_, idx) => (
          <div
            key={idx}
            className="h-12 rounded-md bg-surface-container animate-pulse motion-reduce:animate-none"
          />
        ))}
      </div>
    </div>
  );
}
