import { Module } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { GatewayClient } from './gateway-client';
import { HandoverController } from './handover.controller';
import { InMemoryHandoverRepository } from './handover.repository';
import { HandoverService } from './handover.service';

@Module({
  controllers: [HandoverController],
  providers: [
    InMemoryHandoverRepository,
    GatewayClient,
    {
      provide: HandoverService,
      useFactory: (
        repo: InMemoryHandoverRepository,
        gateway: GatewayClient,
        audit: AuditService,
      ) => new HandoverService(repo, gateway, audit),
      inject: [InMemoryHandoverRepository, GatewayClient, AuditService],
    },
  ],
  exports: [HandoverService, InMemoryHandoverRepository],
})
export class HandoverModule {}
