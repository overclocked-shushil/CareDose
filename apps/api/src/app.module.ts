import { Module } from '@nestjs/common';
import { AuditModule } from './audit/audit.module';
import { AuthModule } from './auth/auth.module';
import { HandoverModule } from './handover/handover.module';
import { HealthModule } from './health/health.module';
import { SummaryModule } from './summary/summary.module';

@Module({
  imports: [AuditModule, AuthModule, HealthModule, HandoverModule, SummaryModule],
})
export class AppModule {}
