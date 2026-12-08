import { Controller, Get, InternalServerErrorException, UseGuards } from '@nestjs/common';
import {
  CurrentAuth,
  Roles,
  RolesGuard,
  SupabaseAuthGuard,
  type AuthContext,
} from './auth-context';
import { getSupabaseAdminClient } from './supabase-admin';

export interface OrganizationSummary {
  id: string;
  slug: string;
  name: string;
  region: string;
  plan: string;
  status: string;
  organizationType?: string;
  city?: string | null;
  state?: string | null;
  createdAt: string;
}

@Controller('organizations')
@UseGuards(SupabaseAuthGuard, RolesGuard)
@Roles('super_admin', 'org_admin')
export class OrganizationsController {
  @Get()
  async list(@CurrentAuth() actor: AuthContext): Promise<OrganizationSummary[]> {
    const admin = getSupabaseAdminClient();
    let query = admin
      .from('organizations')
      .select('id, slug, name, region, plan, status, organization_type, city, state, created_at')
      .order('name', { ascending: true });

    if (actor.role === 'org_admin') {
      query = query.eq('id', actor.organizationId);
    }

    const { data, error } = await query;
    if (error) {
      throw new InternalServerErrorException(`Failed to list organizations: ${error.message}`);
    }

    return (data ?? []).map((row) => ({
      id: row.id as string,
      slug: row.slug as string,
      name: row.name as string,
      region: (row.region as string) ?? 'India',
      plan: (row.plan as string) ?? 'Standard',
      status: row.status as string,
      organizationType: (row.organization_type as string | undefined) ?? 'old_age_home',
      city: (row.city as string | null) ?? null,
      state: (row.state as string | null) ?? null,
      createdAt: row.created_at as string,
    }));
  }
}
