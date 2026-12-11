import { Controller, Get, Module } from '@nestjs/common';
import { AuditModule } from './audit/audit.module';
import { AuthModule } from './auth/auth.module';
import { HandoverModule } from './handover/handover.module';
import { HealthModule } from './health/health.module';
import { MedicationSchedulesModule } from './medication-schedules/medication-schedules.module';
import { NurseModule } from './nurse/nurse.module';
import { OrgModule } from './org/org.module';
import { PatientPortalModule } from './patient-portal/patient-portal.module';
import { PeopleModule } from './people/people.module';
import { RemindersModule } from './reminders/reminders.module';
import { SummaryModule } from './summary/summary.module';

@Controller()
class AppController {
  @Get()
  root() {
    return {
      status: 'ok',
      service: 'caredose-api',
      health: '/api/health',
      endpoints: ['/api/health', '/api/handovers', '/api/summaries', '/api/nurse', '/api/patient'],
    };
  }
}

@Module({
  imports: [
    AuditModule,
    AuthModule,
    HealthModule,
    HandoverModule,
    MedicationSchedulesModule,
    NurseModule,
    OrgModule,
    PatientPortalModule,
    PeopleModule,
    RemindersModule,
    SummaryModule,
  ],
  controllers: [AppController],
})
export class AppModule {}
