export type CircuitState = 'closed' | 'open' | 'half_open';

export class CircuitBreaker {
  private state: CircuitState = 'closed';
  private consecutiveFailures = 0;
  private openedAt = 0;

  constructor(
    private readonly failureThreshold = 5,
    private readonly cooldownMs = 30_000,
    private readonly now: () => number = () => Date.now(),
  ) {}

  getState(): CircuitState {
    if (this.state === 'open' && this.now() - this.openedAt >= this.cooldownMs) {
      this.state = 'half_open';
    }
    return this.state;
  }

  canExecute(): boolean {
    const current = this.getState();
    return current === 'closed' || current === 'half_open';
  }

  recordSuccess(): void {
    this.consecutiveFailures = 0;
    this.state = 'closed';
  }

  recordFailure(): { transitionedToOpen: boolean } {
    this.consecutiveFailures += 1;
    if (this.state === 'half_open' || this.consecutiveFailures >= this.failureThreshold) {
      const wasOpen = this.state === 'open';
      this.state = 'open';
      this.openedAt = this.now();
      return { transitionedToOpen: !wasOpen };
    }
    return { transitionedToOpen: false };
  }
}

export class OrgRateLimiter {
  private readonly windows = new Map<string, number[]>();

  constructor(
    private readonly maxRequestsPerWindow = 60,
    private readonly windowMs = 60_000,
    private readonly now: () => number = () => Date.now(),
  ) {}

  allow(organizationId: string): boolean {
    const currentTime = this.now();
    const cutoff = currentTime - this.windowMs;
    const existing = (this.windows.get(organizationId) ?? []).filter((ts) => ts > cutoff);
    if (existing.length >= this.maxRequestsPerWindow) {
      this.windows.set(organizationId, existing);
      return false;
    }
    existing.push(currentTime);
    this.windows.set(organizationId, existing);
    return true;
  }
}

export class GatewayMetrics {
  private requestCount = 0;
  private fallbackCount = 0;
  private readonly latenciesMs: number[] = [];

  record(latencyMs: number, usedFallback: boolean): void {
    this.requestCount += 1;
    if (usedFallback) {
      this.fallbackCount += 1;
    }
    this.latenciesMs.push(latencyMs);
    if (this.latenciesMs.length > 500) {
      this.latenciesMs.shift();
    }
  }

  private percentile(p: number): number {
    if (this.latenciesMs.length === 0) {
      return 0;
    }
    const sorted = [...this.latenciesMs].sort((a, b) => a - b);
    const idx = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
    return sorted[idx] ?? 0;
  }

  snapshot(circuitState: CircuitState) {
    return {
      requestCount: this.requestCount,
      fallbackCount: this.fallbackCount,
      fallbackRate: this.requestCount === 0 ? 0 : Number((this.fallbackCount / this.requestCount).toFixed(4)),
      p50LatencyMs: this.percentile(50),
      p95LatencyMs: this.percentile(95),
      circuitState,
    };
  }
}
