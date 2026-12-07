import { Global, Module } from '@nestjs/common';
import {
  AUDIT_REPOSITORY,
  AuditService,
  InMemoryAuditRepository,
} from './audit.service';

@Global()
@Module({
  providers: [
    InMemoryAuditRepository,
    {
      provide: AUDIT_REPOSITORY,
      useExisting: InMemoryAuditRepository,
    },
    AuditService,
  ],
  exports: [AuditService, AUDIT_REPOSITORY],
})
export class AuditModule {}
