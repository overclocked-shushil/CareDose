import { processHandoverJob, type HandoverApiClient } from './handover-processor';
import { buildHandoverJobId, buildShiftCron } from './queues';

describe('CareDose Worker Handover Queue', () => {
  it('builds idempotent job IDs per org, date, and shift window', () => {
    const id1 = buildHandoverJobId('org-ananda-blr', '2026-12-06', 'morning_afternoon');
    const id2 = buildHandoverJobId('org-ananda-blr', '2026-12-06', 'morning_afternoon');
    expect(id1).toBe('handover:org-ananda-blr:2026-12-06:morning_afternoon');
    expect(id1).toBe(id2);
    expect(buildShiftCron(7)).toBe('0 7 * * *');
  });

  it('rethrows on intermediate attempts and stores fallback + raises alert on final failure', async () => {
    const storeFallbackAndAlert = jest.fn(async () => undefined);
    const client: HandoverApiClient = {
      generateHandover: jest.fn(async () => {
        throw new Error('gateway down');
      }),
      storeFallbackAndAlert,
    };

    const jobData = {
      organizationId: 'org-ananda-blr',
      shiftDate: '2026-12-06',
      shiftWindow: 'morning_afternoon' as const,
    };

    // Attempt 1 of 3 -> throws for BullMQ retry
    await expect(processHandoverJob(jobData, 0, 3, client)).rejects.toThrow('gateway down');
    expect(storeFallbackAndAlert).not.toHaveBeenCalled();

    // Final attempt (attemptsMade = 2 of 3) -> stores fallback & raises alert
    const result = await processHandoverJob(jobData, 2, 3, client);
    expect(result).toEqual({ status: 'fallback' });
    expect(storeFallbackAndAlert).toHaveBeenCalledWith(jobData, 'gateway down');
  });
});
