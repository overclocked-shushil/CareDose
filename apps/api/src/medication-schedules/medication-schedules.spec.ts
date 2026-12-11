import { computeScheduleLifecycleStatus } from './medication-schedules.service';

describe('computeScheduleLifecycleStatus', () => {
  const istNoon = new Date('2026-12-12T06:30:00.000Z'); // 2026-12-12 12:00 IST

  test('start date tomorrow returns upcoming', () => {
    expect(
      computeScheduleLifecycleStatus(
        { is_active: true, start_date: '2026-12-13', end_date: '2026-12-20' },
        { timezone: 'Asia/Kolkata', now: istNoon },
      ),
    ).toBe('upcoming');
  });

  test('start date today and end date today returns active', () => {
    expect(
      computeScheduleLifecycleStatus(
        { is_active: true, start_date: '2026-12-12', end_date: '2026-12-12' },
        { timezone: 'Asia/Kolkata', now: istNoon },
      ),
    ).toBe('active');
  });

  test('end date yesterday returns expired', () => {
    expect(
      computeScheduleLifecycleStatus(
        { is_active: true, start_date: '2026-12-01', end_date: '2026-12-11' },
        { timezone: 'Asia/Kolkata', now: istNoon },
      ),
    ).toBe('expired');
  });

  test('end date today returns active', () => {
    expect(
      computeScheduleLifecycleStatus(
        { is_active: true, start_date: '2026-12-01', end_date: '2026-12-12' },
        { timezone: 'Asia/Kolkata', now: istNoon },
      ),
    ).toBe('active');
  });

  test('manually deactivated schedule whose end date has passed remains inactive', () => {
    expect(
      computeScheduleLifecycleStatus(
        { is_active: false, start_date: '2026-12-01', end_date: '2026-12-09' },
        { timezone: 'Asia/Kolkata', now: istNoon },
      ),
    ).toBe('inactive');
  });

  test('evaluates date boundary around midnight IST without UTC shift', () => {
    const beforeMidnightIst = new Date('2026-12-11T18:29:00.000Z'); // 2026-12-11 23:59 IST
    const atMidnightIst = new Date('2026-12-11T18:30:00.000Z'); // 2026-12-12 00:00 IST

    const row = { is_active: true, start_date: '2026-12-01', end_date: '2026-12-11' };
    expect(computeScheduleLifecycleStatus(row, { timezone: 'Asia/Kolkata', now: beforeMidnightIst })).toBe('active');
    expect(computeScheduleLifecycleStatus(row, { timezone: 'Asia/Kolkata', now: atMidnightIst })).toBe('expired');
  });
});
