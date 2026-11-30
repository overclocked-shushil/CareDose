import { Controller, Get } from '@nestjs/common';

interface HealthResponse {
  status: 'ok';
  service: 'caredose-api';
  phase: 'Phase 1 — scaffold only';
  timestamp: string;
  note: string;
}

@Controller('health')
export class HealthController {
  @Get()
  check(): HealthResponse {
    return {
      status: 'ok',
      service: 'caredose-api',
      phase: 'Phase 1 — scaffold only',
      timestamp: new Date().toISOString(),
      note: 'No database or queue connections in Phase 1. This is a stub endpoint only.',
    };
  }
}
