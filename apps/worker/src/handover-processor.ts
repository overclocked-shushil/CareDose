import type { HandoverJobData } from './queues';

export interface HandoverApiClient {
  generateHandover(data: HandoverJobData): Promise<{ id: string }>;
  storeFallbackAndAlert(data: HandoverJobData, reason: string): Promise<void>;
}

export class HttpHandoverApiClient implements HandoverApiClient {
  constructor(private readonly apiBaseUrl = process.env.API_BASE_URL ?? 'http://127.0.0.1:3001/api') {}

  async generateHandover(data: HandoverJobData): Promise<{ id: string }> {
    const res = await fetch(`${this.apiBaseUrl.replace(/\/$/, '')}/handovers/generate`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-dev-user-id': 'system-worker',
        'x-dev-role': 'org_admin',
        'x-dev-org-id': data.organizationId,
      },
      body: JSON.stringify({
        shiftWindow: data.shiftWindow,
        shiftDate: data.shiftDate,
      }),
    });
    if (!res.ok) {
      throw new Error(`API handover generation failed with HTTP ${res.status}`);
    }
    return (await res.json()) as { id: string };
  }

  async storeFallbackAndAlert(data: HandoverJobData, reason: string): Promise<void> {
    console.error(
      `[CareDose Worker] Final failure for org=${data.organizationId} window=${data.shiftWindow}: ${reason}`,
    );
  }
}

export async function processHandoverJob(
  data: HandoverJobData,
  attemptsMade: number,
  maxAttempts: number,
  client: HandoverApiClient,
): Promise<{ status: 'generated' | 'fallback'; draftId?: string }> {
  try {
    const draft = await client.generateHandover(data);
    return { status: 'generated', draftId: draft.id };
  } catch (err) {
    const isFinalAttempt = attemptsMade + 1 >= maxAttempts;
    if (!isFinalAttempt) {
      throw err;
    }
    await client.storeFallbackAndAlert(
      data,
      err instanceof Error ? err.message : 'unknown_error',
    );
    return { status: 'fallback' };
  }
}
