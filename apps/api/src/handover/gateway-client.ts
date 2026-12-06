import { createHash } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { SLM_SAFETY_BOUNDARIES } from '@caredose/shared';

export interface GatewaySummaryResult {
  summary: string;
  validated: boolean;
  fallbackReason?: string;
  model: string;
  sourceHash: string;
  generatedAt: string;
}

export interface GatewayHealthSnapshot {
  status: string;
  provider?: string;
  circuitState: string;
  requestCount: number;
  fallbackRate: number;
  p50LatencyMs: number;
  p95LatencyMs: number;
}

@Injectable()
export class GatewayClient {
  private readonly baseUrl = (process.env.LLM_GATEWAY_URL ?? 'http://127.0.0.1:3002').replace(
    /\/$/,
    '',
  );
  private readonly serviceToken =
    process.env.LLM_GATEWAY_SERVICE_TOKEN ?? 'dev-gateway-token';

  private hashText(text: string): string {
    return createHash('sha256').update(text, 'utf8').digest('hex');
  }

  async summarizeOne(organizationId: string, text: string): Promise<GatewaySummaryResult> {
    try {
      const res = await fetch(`${this.baseUrl}/v1/summarize`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${this.serviceToken}`,
        },
        body: JSON.stringify({ organizationId, text }),
      });
      if (!res.ok) {
        throw new Error(`Gateway HTTP ${res.status}`);
      }
      return (await res.json()) as GatewaySummaryResult;
    } catch {
      return {
        summary: text,
        validated: false,
        fallbackReason: 'slm_unavailable',
        model: SLM_SAFETY_BOUNDARIES.modelId,
        sourceHash: this.hashText(text),
        generatedAt: new Date().toISOString(),
      };
    }
  }

  async summarizeHandover(
    organizationId: string,
    entries: Array<{ residentId: string; observationText: string }>,
  ): Promise<Array<GatewaySummaryResult & { residentId: string }>> {
    try {
      const res = await fetch(`${this.baseUrl}/v1/handover`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${this.serviceToken}`,
        },
        body: JSON.stringify({ organizationId, entries }),
      });
      if (!res.ok) {
        throw new Error(`Gateway HTTP ${res.status}`);
      }
      const data = (await res.json()) as {
        entries: Array<GatewaySummaryResult & { residentId: string }>;
      };
      return data.entries;
    } catch {
      const now = new Date().toISOString();
      return entries.map((entry) => ({
        residentId: entry.residentId,
        summary: entry.observationText,
        validated: false,
        fallbackReason: 'slm_unavailable',
        model: SLM_SAFETY_BOUNDARIES.modelId,
        sourceHash: this.hashText(entry.observationText),
        generatedAt: now,
      }));
    }
  }

  async getHealth(): Promise<GatewayHealthSnapshot> {
    try {
      const res = await fetch(`${this.baseUrl}/health`);
      if (!res.ok) {
        throw new Error(`Gateway HTTP ${res.status}`);
      }
      return (await res.json()) as GatewayHealthSnapshot;
    } catch {
      return {
        status: 'unreachable',
        circuitState: 'open',
        requestCount: 0,
        fallbackRate: 0,
        p50LatencyMs: 0,
        p95LatencyMs: 0,
      };
    }
  }
}
