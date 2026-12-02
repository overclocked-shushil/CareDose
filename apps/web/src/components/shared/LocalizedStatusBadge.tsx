'use client';

import { StatusBadge, type StatusBadgeProps } from '@caredose/ui';
import { useTranslations } from 'next-intl';

/**
 * Renders a medication status with the active locale's label and description.
 * English canonical copy remains the fallback inside StatusBadge when no override is passed.
 */
export function LocalizedStatusBadge({
  status,
  label,
  description,
  ...props
}: StatusBadgeProps) {
  const t = useTranslations('statuses');

  return (
    <StatusBadge
      {...props}
      status={status}
      label={label ?? t(`${status}.label`)}
      description={description ?? t(`${status}.description`)}
    />
  );
}
