import {
  CAREDOSE_DARK_COLORS,
  CAREDOSE_LIGHT_COLORS,
  DEFAULT_LOCALE,
  MEDICATION_STATUS_LIST,
  MEDICATION_STATUS_VALUES,
  SUPPORTED_LOCALES,
  USER_ROLES,
  formatOrganizationDate,
  formatOrganizationTime,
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
});
