import { BadRequestException, ForbiddenException } from '@nestjs/common';
import {
  computeInventoryAlertState,
  computeShiftStatus,
  OrgService,
  validateBulkInventoryItems,
} from './org.service';
import { computeDutyStatusFromShift } from './shift-status';
import type { AuthContext } from '../auth/auth-context';

describe('OrgService helpers', () => {
  test('computeInventoryAlertState derives OK, Low, Reorder thresholds', () => {
    expect(computeInventoryAlertState(0, 0)).toBe('Reorder');
    expect(computeInventoryAlertState(0, 10)).toBe('Reorder');
    expect(computeInventoryAlertState(5, 10)).toBe('Reorder');
    expect(computeInventoryAlertState(10, 10)).toBe('Low');
    expect(computeInventoryAlertState(15, 5)).toBe('Low');
    expect(computeInventoryAlertState(15, 10)).toBe('Low');
    expect(computeInventoryAlertState(20, 10)).toBe('Low');
    expect(computeInventoryAlertState(21, 10)).toBe('OK');
  });

  test('computeShiftStatus handles standard and midnight-crossing shifts', () => {
    // Standard shift 06:00 - 14:00 on today
    expect(
      computeShiftStatus('2026-12-12', '06:00 – 14:00', true, 'upcoming', '2026-12-12', '2026-12-11', 5 * 60),
    ).toBe('upcoming');
    expect(
      computeShiftStatus('2026-12-12', '06:00 – 14:00', true, 'upcoming', '2026-12-12', '2026-12-11', 9 * 60),
    ).toBe('on_shift');
    expect(
      computeShiftStatus('2026-12-12', '06:00 – 14:00', true, 'upcoming', '2026-12-12', '2026-12-11', 15 * 60),
    ).toBe('completed');

    // Midnight-crossing shift 22:00 - 06:00 started yesterday at 22:00, now 02:30 today
    expect(
      computeShiftStatus('2026-12-11', '22:00 – 06:00', true, 'upcoming', '2026-12-12', '2026-12-11', 2 * 60 + 30),
    ).toBe('on_shift');

    // Midnight-crossing shift 22:00 - 06:00 started yesterday, now 07:00 today -> completed
    expect(
      computeShiftStatus('2026-12-11', '22:00 – 06:00', true, 'upcoming', '2026-12-12', '2026-12-11', 7 * 60),
    ).toBe('completed');

    // Unassigned shift
    expect(
      computeShiftStatus('2026-12-12', '14:00 – 22:00', false, 'unassigned', '2026-12-12', '2026-12-11', 10 * 60),
    ).toBe('unassigned');
  });

  test('computeDutyStatusFromShift evaluates IST and midnight-crossing shifts deterministically', () => {
    const morning = 'Morning, 07:00–14:00 IST';
    const afternoon = 'Afternoon, 14:00–21:00 IST';
    const night = 'Night, 22:00–06:00 IST';

    // 03:06 IST (2026-12-11T21:36:00Z): Morning and Afternoon are Upcoming
    const at0306Ist = new Date('2026-12-11T21:36:00.000Z');
    expect(computeDutyStatusFromShift(morning, { employmentStatus: 'active', timezone: 'Asia/Kolkata', now: at0306Ist })).toBe('Upcoming');
    expect(computeDutyStatusFromShift(afternoon, { employmentStatus: 'active', timezone: 'Asia/Kolkata', now: at0306Ist })).toBe('Upcoming');

    // 08:00 IST (2026-12-12T02:30:00Z): Morning is On Shift, Afternoon is Upcoming
    const at0800Ist = new Date('2026-12-12T02:30:00.000Z');
    expect(computeDutyStatusFromShift(morning, { employmentStatus: 'active', timezone: 'Asia/Kolkata', now: at0800Ist })).toBe('On Shift');
    expect(computeDutyStatusFromShift(afternoon, { employmentStatus: 'active', timezone: 'Asia/Kolkata', now: at0800Ist })).toBe('Upcoming');

    // 15:00 IST (2026-12-12T09:30:00Z): Afternoon is On Shift, Morning is Completed
    const at1500Ist = new Date('2026-12-12T09:30:00.000Z');
    expect(computeDutyStatusFromShift(afternoon, { employmentStatus: 'active', timezone: 'Asia/Kolkata', now: at1500Ist })).toBe('On Shift');
    expect(computeDutyStatusFromShift(morning, { employmentStatus: 'active', timezone: 'Asia/Kolkata', now: at1500Ist })).toBe('Completed');

    // 23:00 IST (2026-12-12T17:30:00Z): Night 22:00-06:00 is On Shift
    const at2300Ist = new Date('2026-12-12T17:30:00.000Z');
    expect(computeDutyStatusFromShift(night, { employmentStatus: 'active', timezone: 'Asia/Kolkata', now: at2300Ist })).toBe('On Shift');

    // 05:00 IST (2026-12-12T23:30:00Z): Same night shift is still On Shift
    const at0500Ist = new Date('2026-12-12T23:30:00.000Z');
    expect(computeDutyStatusFromShift(night, { employmentStatus: 'active', timezone: 'Asia/Kolkata', now: at0500Ist })).toBe('On Shift');

    // 07:00 IST (2026-12-13T01:30:00Z): Night shift is Completed
    const at0700Ist = new Date('2026-12-13T01:30:00.000Z');
    expect(computeDutyStatusFromShift(night, { employmentStatus: 'active', timezone: 'Asia/Kolkata', now: at0700Ist })).toBe('Completed');

    // Inactive employee or unassigned shift label -> Unassigned (never On Shift)
    expect(computeDutyStatusFromShift(morning, { employmentStatus: 'inactive', timezone: 'Asia/Kolkata', now: at0800Ist })).toBe('Unassigned');
    expect(computeDutyStatusFromShift('Unassigned', { employmentStatus: 'active', timezone: 'Asia/Kolkata', now: at0800Ist })).toBe('Unassigned');
  });

  test('OrgService rejects requests without organizationId and invalid createInventoryItem', async () => {
    const svc = new OrgService();
    const noOrgAuth = { userId: 'u1', role: 'org_admin', organizationId: null } as unknown as AuthContext;
    await expect(svc.getDashboard(noOrgAuth)).rejects.toThrow(ForbiddenException);

    const validAuth = { userId: 'u1', role: 'org_admin', organizationId: 'org-1' } as unknown as AuthContext;
    await expect(
      svc.createInventoryItem(validAuth, {
        itemName: 'Test',
        category: 'Medication',
        unit: 'Tablets',
        storageUnit: 'Shelf A',
        currentStock: -1,
        reorderThreshold: 5,
      }),
    ).rejects.toThrow(BadRequestException);

    await expect(svc.bulkCreateInventoryItems(noOrgAuth, [])).rejects.toThrow(ForbiddenException);
    await expect(svc.bulkCreateInventoryItems(validAuth, [])).rejects.toThrow(BadRequestException);
  });

  test('validateBulkInventoryItems validates 20 medicines, empty fields, negative stock, invalid expiry, and duplicates', () => {
    const twentyValid = Array.from({ length: 20 }, (_, i) => ({
      itemName: `Medicine ${i + 1}`,
      category: 'Medication',
      strengthFormulation: '500mg Tablet',
      storageUnit: 'Cabinet A',
      currentStock: 25 + i,
      unit: 'Tablets',
      reorderThreshold: 10,
      batchNumber: `BATCH-${i + 1}`,
      expiryDate: '2027-06-30',
    }));
    const validRes = validateBulkInventoryItems(twentyValid);
    expect(validRes.rowErrors).toHaveLength(0);
    expect(validRes.normalized).toHaveLength(20);

    const invalidBatch = validateBulkInventoryItems([
      {
        itemName: '',
        category: 'Medication',
        storageUnit: '',
        currentStock: -5,
        unit: 'Tablets',
        reorderThreshold: -1,
        expiryDate: '2026-02-30',
      },
      {
        itemName: 'Paracetamol',
        category: 'Medication',
        strengthFormulation: '500mg',
        storageUnit: 'Shelf A',
        currentStock: 10,
        unit: 'Tablets',
        reorderThreshold: 5,
        batchNumber: 'B1',
        expiryDate: '2027-01-15',
      },
      {
        itemName: 'paracetamol',
        category: 'Medication',
        strengthFormulation: '500mg',
        storageUnit: 'Shelf B',
        currentStock: 15,
        unit: 'Tablets',
        reorderThreshold: 5,
        batchNumber: 'b1',
        expiryDate: '2027-01-15',
      },
    ]);
    expect(invalidBatch.rowErrors.some((e) => e.rowIndex === 0 && e.field === 'itemName')).toBe(true);
    expect(invalidBatch.rowErrors.some((e) => e.rowIndex === 0 && e.field === 'storageUnit')).toBe(true);
    expect(invalidBatch.rowErrors.some((e) => e.rowIndex === 0 && e.field === 'currentStock')).toBe(true);
    expect(invalidBatch.rowErrors.some((e) => e.rowIndex === 0 && e.field === 'reorderThreshold')).toBe(true);
    expect(invalidBatch.rowErrors.some((e) => e.rowIndex === 0 && e.field === 'expiryDate')).toBe(true);
    expect(invalidBatch.rowErrors.some((e) => e.rowIndex === 2 && e.message.includes('Duplicate'))).toBe(true);
  });
});
