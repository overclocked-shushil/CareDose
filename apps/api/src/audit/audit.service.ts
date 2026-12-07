import { Inject, Injectable, Optional } from '@nestjs/common';
import type { AuditEvent, AuditEventType, UserRole } from '@caredose/shared';

export interface AuditRepository {
  append(event: AuditEvent): Promise<void>;
  listByOrganization(organizationId: string): Promise<AuditEvent[]>;
  countAll(): Promise<number>;
}

export const AUDIT_REPOSITORY = Symbol('AUDIT_REPOSITORY');

@Injectable()
export class InMemoryAuditRepository implements AuditRepository {
  private readonly events: AuditEvent[] = [];

  async append(event: AuditEvent): Promise<void> {
    this.events.push({ ...event });
  }

  async listByOrganization(organizationId: string): Promise<AuditEvent[]> {
    return this.events
      .filter((e) => e.organizationId === organizationId)
      .slice()
      .reverse();
  }

  async countAll(): Promise<number> {
    return this.events.length;
  }
}

@Injectable()
export class AuditService {
  private readonly repo: AuditRepository;

  constructor(@Optional() @Inject(AUDIT_REPOSITORY) repo?: AuditRepository) {
    this.repo = repo ?? new InMemoryAuditRepository();
  }

  async record(params: {
    type: AuditEventType;
    actorId: string;
    actorRole: UserRole;
    organizationId: string;
    resourceId: string;
    sourceHash?: string;
    metadata?: Record<string, string | number | boolean>;
  }): Promise<AuditEvent> {
    const event: AuditEvent = {
      id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      type: params.type,
      actorId: params.actorId,
      actorRole: params.actorRole,
      organizationId: params.organizationId,
      resourceId: params.resourceId,
      timestamp: new Date().toISOString(),
      ...(params.sourceHash ? { sourceHash: params.sourceHash } : {}),
      ...(params.metadata ? { metadata: params.metadata } : {}),
    };
    await this.repo.append(event);
    return event;
  }

  async listByOrganization(organizationId: string): Promise<AuditEvent[]> {
    return this.repo.listByOrganization(organizationId);
  }

  async countAll(): Promise<number> {
    return this.repo.countAll();
  }
}
