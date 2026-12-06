import {
  CAREDOSE_DARK_COLORS,
  CAREDOSE_LIGHT_COLORS,
  DEFAULT_LOCALE,
  MEDICATION_STATUS_LIST,
  MEDICATION_STATUS_VALUES,
  SUPPORTED_LOCALES,
  USER_ROLES,
  canTransitionHandoverStatus,
  findAttentionTerms,
  formatOrganizationDate,
  formatOrganizationTime,
  groupMedicationEventsByStatus,
  isSupportedLocale,
} from './index';

describe('@caredose/shared', () => {
  it('defines all four CareDose user roles', () => {
    expect(USER_ROLES).toEqual(['super_admin', 'org_admin', 'nurse_caregiver', 'patient_family']);
  });

  it('defines en, hi, kn locales with en as default', () => {
    expect(SUPPORTED_LOCALES).toEqual(['en', 'hi', 'kn']);
    expect(DEFAULT_LOCALE).toBe('en');
    expect(isSupportedLocale('hi')).toBe(true);
    expect(isSupportedLocale('kn')).toBe(true);
    expect(isSupportedLocale('es')).toBe(false);
  });

  it('defines exactly the 8 canonical medication statuses with paired icons', () => {
    expect(MEDICATION_STATUS_VALUES).toHaveLength(8);
    expect(MEDICATION_STATUS_LIST.map((s) => s.label)).toEqual([
      'Upcoming',
      'Due',
      'Overdue',
      'Administered',
      'Delayed',
      'Refused',
      'Not Given',
      'Missed',
    ]);
    for (const status of MEDICATION_STATUS_LIST) {
      expect(status.iconName.length).toBeGreaterThan(0);
      expect(status.description.length).toBeGreaterThan(0);
    }
  });

  it('keeps light and dark palettes aligned with identical token keys', () => {
    expect(Object.keys(CAREDOSE_LIGHT_COLORS).sort()).toEqual(
      Object.keys(CAREDOSE_DARK_COLORS).sort(),
    );
    expect(CAREDOSE_LIGHT_COLORS.primary).toBe('#00433D');
    expect(CAREDOSE_LIGHT_COLORS.background).toBe('#F9FAF6');
    expect(CAREDOSE_DARK_COLORS.background).toBe('#111412');
  });

  it('formats dates and times using explicit organization timezone', () => {
    const sampleUtc = '2026-11-26T02:30:00.000Z';
    const istTime = formatOrganizationTime(sampleUtc, 'en', 'Asia/Kolkata');
    const utcTime = formatOrganizationTime(sampleUtc, 'en', 'UTC');
    expect(istTime).toContain('8:00');
    expect(utcTime).toContain('2:30');
    expect(formatOrganizationDate(sampleUtc, 'en', 'Asia/Kolkata')).toContain('2026');
  });

  it('matches attention terms neutrally without severity ratings', () => {
    const terms = findAttentionTerms(
      'Resident A had a fall near the bed, mild pain, fever, and refused dinner with poor intake.',
    );
    expect(terms).toEqual(
      expect.arrayContaining(['falls', 'pain', 'fever/temperature', 'refused', 'poor intake']),
    );
    expect(findAttentionTerms('Slept comfortably all night.')).toEqual([]);
  });

  it('groups medication events by all 8 canonical statuses', () => {
    const grouped = groupMedicationEventsByStatus([
      {
        id: '1',
        medicationName: 'Metformin',
        doseLabel: '500mg',
        scheduledAt: '08:00 IST',
        status: 'administered',
      },
      {
        id: '2',
        medicationName: 'Amlodipine',
        doseLabel: '5mg',
        scheduledAt: '13:00 IST',
        status: 'refused',
      },
    ]);
    expect(grouped.administered).toHaveLength(1);
    expect(grouped.refused).toHaveLength(1);
    expect(grouped.overdue).toHaveLength(0);
  });

  it('enforces strict handover state machine transitions and rejects illegal ones', () => {
    expect(canTransitionHandoverStatus('draft', 'reviewed')).toBe(true);
    expect(canTransitionHandoverStatus('draft', 'acknowledged')).toBe(false);
    expect(canTransitionHandoverStatus('reviewed', 'acknowledged')).toBe(true);
    expect(canTransitionHandoverStatus('acknowledged', 'draft')).toBe(false);
    expect(canTransitionHandoverStatus('superseded', 'reviewed')).toBe(false);
  });
});
