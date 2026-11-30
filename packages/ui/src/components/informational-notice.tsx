import * as React from 'react';
import { Info } from 'lucide-react';
import { cn } from '../lib/cn';

export interface InformationalNoticeProps {
  title?: string;
  description?: string;
  icon?: React.ReactNode;
  compact?: boolean;
  className?: string;
}

const DEFAULT_TITLE = 'Informational Use Only';
const DEFAULT_DESCRIPTION =
  'CareDose is a medication reminder and administration recordkeeping platform. It does not prescribe medicines, diagnose conditions, or make clinical decisions. All clinical instructions must come from authorized healthcare professionals.';

/**
 * Calm, persistent safety notice clarifying that CareDose provides
 * informational recordkeeping only. Renders with sensible defaults so it
 * can be dropped in without arguments.
 *
 * @param compact - Use a shorter single-line variant for mobile shells.
 */
export function InformationalNotice({
  title = DEFAULT_TITLE,
  description = DEFAULT_DESCRIPTION,
  icon,
  compact = false,
  className,
}: InformationalNoticeProps): React.ReactElement {
  if (compact) {
    return (
      <div
        role="note"
        aria-label={title}
        className={cn(
          'flex items-center gap-2 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-700 px-3 py-2 text-xs text-amber-800 dark:text-amber-200',
          className,
        )}
      >
        <Info className="w-3.5 h-3.5 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden />
        <span>
          <strong className="font-semibold">Informational only.</strong> CareDose does not prescribe
          medicines or make clinical decisions.
        </span>
      </div>
    );
  }

  return (
    <section
      aria-label={title}
      className={cn(
        'rounded-lg bg-surface-container border border-outline-variant p-4 flex items-start gap-3',
        className,
      )}
    >
      <span className="text-primary shrink-0 mt-0.5" aria-hidden="true">
        {icon ?? <Info className="w-5 h-5" />}
      </span>
      <div className="flex flex-col gap-1">
        <p className="font-semibold text-sm text-on-surface">{title}</p>
        <p className="text-sm text-on-surface-variant text-pretty">{description}</p>
      </div>
    </section>
  );
}
