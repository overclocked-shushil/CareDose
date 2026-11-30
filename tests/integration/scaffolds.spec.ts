import { MEDICATION_STATUS_VALUES, SUPPORTED_LOCALES, USER_ROLES } from '@caredose/shared';

describe('CareDose Phase 1 Integration Baseline', () => {
  it('exposes the 4 canonical roles, 3 locales, and 8 medication statuses', () => {
    expect(Object.values(USER_ROLES)).toHaveLength(4);
    expect(SUPPORTED_LOCALES).toEqual(['en', 'hi', 'kn']);
    expect(MEDICATION_STATUS_VALUES).toHaveLength(8);
  });
});
