'use client';

import { useState } from 'react';
import {
  FAMILY_CARE_UPDATES,
  FAMILY_NOTIFICATIONS,
  FAMILY_SCHEDULE_PLACEHOLDERS,
  FAMILY_VITALS_PLACEHOLDERS,
} from './workspace-data';

export type FamilySection = 'today' | 'history' | 'updates' | 'alerts';

export function useFamilyWorkspace() {
  const [activeSection, setActiveSection] = useState<FamilySection>('today');

  const medications = FAMILY_SCHEDULE_PLACEHOLDERS;
  const vitals = FAMILY_VITALS_PLACEHOLDERS;
  const updates = FAMILY_CARE_UPDATES;
  const notifications = FAMILY_NOTIFICATIONS;

  const doneCount = medications.filter((m) => m.status === 'administered').length;
  const upcomingCount = medications.filter((m) => m.status === 'upcoming').length;

  return {
    activeSection,
    setActiveSection,
    medications,
    vitals,
    updates,
    notifications,
    doneCount,
    upcomingCount,
  };
}
