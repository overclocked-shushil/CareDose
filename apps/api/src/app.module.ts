import { Controller, Get, Module } from '@nestjs/common';
import { AuditModule } from './audit/audit.module';
import { AuthModule } from './auth/auth.module';
import { HandoverModule } from './handover/handover.module';
import { HealthModule } from './health/health.module';
import { PeopleModule } from './people/people.module';
import { SummaryModule } from './summary/summary.module';

@Controller()
class AppController {
  @Get()
  root() {
    return {
      status: 'ok',
      service: 'caredose-api',
      health: '/api/health',
      endpoints: ['/api/health', '/api/handovers', '/api/summaries'],
    };
  }
}

@Module({
  imports: [AuditModule, AuthModule, HealthModule, HandoverModule, PeopleModule, SummaryModule],
  controllers: [AppController],
})
export class AppModule {}
