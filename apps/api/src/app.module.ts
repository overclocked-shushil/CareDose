import { Module } from '@nestjs/common';
import { AuditModule } from './audit/audit.module';
import { HandoverModule } from './handover/handover.module';
import { HealthModule } from './health/health.module';
import { SummaryModule } from './summary/summary.module';

@Module({
  imports: [AuditModule, HealthModule, HandoverModule, SummaryModule],
})
export class AppModule {}
