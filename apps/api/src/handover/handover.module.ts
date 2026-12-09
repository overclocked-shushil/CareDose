import { Module } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { GatewayClient } from './gateway-client';
import { HandoverController } from './handover.controller';
import { InMemoryHandoverRepository, type HandoverRepository } from './handover.repository';
import { HandoverService } from './handover.service';
import { SupabaseHandoverRepository } from './supabase-handover.repository';

function isSupabaseConfigured(): boolean {
  const url = process.env.SUPABASE_URL?.trim() ?? '';
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ?? '';
  return (
    url.length > 0 &&
    key.length > 0 &&
    !url.includes('placeholder') &&
    !key.includes('placeholder')
  );
}

@Module({
  controllers: [HandoverController],
  providers: [
    InMemoryHandoverRepository,
    SupabaseHandoverRepository,
    GatewayClient,
    {
      provide: 'HANDOVER_REPOSITORY',
      useFactory: (
        inMemory: InMemoryHandoverRepository,
        supabaseRepo: SupabaseHandoverRepository,
      ): HandoverRepository => (isSupabaseConfigured() ? supabaseRepo : inMemory),
      inject: [InMemoryHandoverRepository, SupabaseHandoverRepository],
    },
    {
      provide: HandoverService,
      useFactory: (
        repo: HandoverRepository,
        gateway: GatewayClient,
        audit: AuditService,
      ) => new HandoverService(repo, gateway, audit),
      inject: ['HANDOVER_REPOSITORY', GatewayClient, AuditService],
    },
  ],
  exports: [HandoverService, InMemoryHandoverRepository, SupabaseHandoverRepository],
})
export class HandoverModule {}
