import { Queue, Worker } from 'bullmq';
import IORedis from 'ioredis';
import { PRODUCT_SAFETY_BOUNDARIES, SHIFT_WINDOW_VALUES, type ShiftWindow } from '@caredose/shared';
import { HttpHandoverApiClient, processHandoverJob } from './handover-processor';
import {
  HANDOVER_GENERATION_QUEUE,
  PLANNED_STUB_QUEUES,
  buildHandoverJobId,
  buildShiftCron,
  currentIstDate,
  type HandoverJobData,
} from './queues';

const DEFAULT_SHIFT_HOURS_IST: Record<ShiftWindow, number> = {
  morning_afternoon: Number(process.env.SHIFT_MORNING_END_IST ?? 7),
  afternoon_night: Number(process.env.SHIFT_AFTERNOON_END_IST ?? 14),
  night_morning: Number(process.env.SHIFT_NIGHT_END_IST ?? 21),
};

async function startWorker() {
  const redisUrl = process.env.REDIS_URL ?? 'redis://127.0.0.1:6379';
  const connection = new IORedis(redisUrl, { maxRetriesPerRequest: null });
  const apiClient = new HttpHandoverApiClient();

  const handoverQueue = new Queue<HandoverJobData>(HANDOVER_GENERATION_QUEUE, {
    connection,
    defaultJobOptions: {
      attempts: 3,
      backoff: { type: 'exponential', delay: 2000 },
      removeOnComplete: 50,
      removeOnFail: 50,
    },
  });

  const orgIds = (process.env.WORKER_ORG_IDS ?? 'org-ananda-blr,org-seva-mys')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  for (const organizationId of orgIds) {
    for (const shiftWindow of SHIFT_WINDOW_VALUES) {
      const hourIst = DEFAULT_SHIFT_HOURS_IST[shiftWindow];
      const shiftDate = currentIstDate();
      await handoverQueue.upsertJobScheduler(
        buildHandoverJobId(organizationId, shiftDate, shiftWindow),
        {
          pattern: buildShiftCron(hourIst),
          tz: 'Asia/Kolkata',
        },
        {
          name: 'generate-handover',
          data: { organizationId, shiftDate, shiftWindow },
        },
      );
    }
  }

  const worker = new Worker<HandoverJobData>(
    HANDOVER_GENERATION_QUEUE,
    async (job) => {
      const maxAttempts = job.opts.attempts ?? 3;
      return processHandoverJob(job.data, job.attemptsMade, maxAttempts, apiClient);
    },
    { connection, concurrency: 2 },
  );

  worker.on('failed', (job, err) => {
    console.error(`[CareDose Worker] Job ${job?.id ?? 'unknown'} failed: ${err.message}`);
  });

  console.log('[CareDose Worker] Safety boundary:', PRODUCT_SAFETY_BOUNDARIES.nonClinicalScope);
  console.log(`[CareDose Worker] Active queue: ${HANDOVER_GENERATION_QUEUE}`);
  console.log(`[CareDose Worker] Planned Phase 2+ stub queues: ${PLANNED_STUB_QUEUES.join(', ')}`);
}

if (process.env.NODE_ENV !== 'test') {
  startWorker().catch((err) => {
    console.error('[CareDose Worker] Startup failed:', err);
    process.exit(1);
  });
}
