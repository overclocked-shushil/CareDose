/**
 * CareDose Worker — Phase 1 Scaffold
 *
 * This is a stub implementation. BullMQ workers will be implemented
 * in Phase 2 when the queue infrastructure is connected.
 *
 * Future queue names (Phase 2+):
 * - dose-reminders: Send medication reminder notifications
 * - dose-overdue-alerts: Alert nurses when doses are overdue
 * - inventory-restock: Flag low-stock medications
 * - report-generation: Generate weekly/monthly compliance reports
 */

import { PRODUCT_SAFETY_BOUNDARIES } from '@caredose/shared';

console.log('[CareDose Worker] Phase 1 scaffold starting...');
console.log('[CareDose Worker] Safety boundary:', PRODUCT_SAFETY_BOUNDARIES.nonClinicalScope);
console.log('[CareDose Worker] No queue connections in Phase 1 — stub mode.');
console.log('[CareDose Worker] Set REDIS_URL env var and implement workers in Phase 2.');

// In Phase 2, initialize BullMQ workers here:
// import { Worker } from 'bullmq';
// import { createRedisConnection } from './lib/redis';
// const connection = createRedisConnection(process.env.REDIS_URL!);
// const doseReminderWorker = new Worker('dose-reminders', async (job) => { ... }, { connection });

// Keep process alive to allow inspection
if (process.env.NODE_ENV !== 'test') {
  console.log('[CareDose Worker] Stub process running. Ctrl+C to exit.');
  setInterval(() => {
    // Heartbeat — no-op in Phase 1
  }, 30_000);
}
