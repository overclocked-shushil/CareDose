import * as React from 'react';
import {
  AlertTriangle,
  Ban,
  BellRing,
  CheckCircle2,
  Clock,
  PauseCircle,
  Timer,
  XCircle,
} from 'lucide-react';
import {
  MEDICATION_STATUS_MAP,
  type MedicationStatus,
  type MedicationStatusIconName,
  type StatusSemanticTone,
} from '@caredose/shared';
import { Badge, type BadgeProps } from './badge';

const STATUS_ICON_COMPONENTS: Record<
  MedicationStatusIconName,
  React.ComponentType<{ className?: string }>
> = {
  Clock,
  BellRing,
  AlertTriangle,
  CheckCircle2,
  Timer,
  Ban,
  PauseCircle,
  XCircle,
};

const TONE_TO_BADGE_VARIANT: Record<StatusSemanticTone, NonNullable<BadgeProps['variant']>> = {
  neutral: 'neutral',
  primary: 'primary',
  success: 'success',
  warning: 'warning',
  error: 'error',
  tertiary: 'tertiary',
};

export interface StatusBadgeProps extends Omit<BadgeProps, 'variant' | 'icon' | 'children'> {
  status: MedicationStatus;
  /** Optional translated label overriding the canonical English status label */
  label?: string;
  /** Optional translated description used in the accessible name */
  description?: string;
}

/**
 * Accessible medication status badge pairing semantic color, icon, and text label.
 */
export function StatusBadge({
  status,
  label,
  description,
  size = 'sm',
  ...props
}: StatusBadgeProps): React.ReactElement {
  const descriptor = MEDICATION_STATUS_MAP[status];
  const Icon = STATUS_ICON_COMPONENTS[descriptor.iconName];
  const displayLabel = label ?? descriptor.label;
  const displayDescription = description ?? descriptor.description;

  return (
    <Badge
      role="status"
      variant={TONE_TO_BADGE_VARIANT[descriptor.tone]}
      size={size}
      icon={<Icon className="w-4 h-4" />}
      aria-label={`${displayLabel}: ${displayDescription}`}
      {...props}
    >
      {displayLabel}
    </Badge>
  );
}
