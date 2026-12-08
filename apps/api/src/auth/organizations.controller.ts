import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import {
  CurrentAuth,
  Roles,
  RolesGuard,
  SupabaseAuthGuard,
  type AuthContext,
} from './auth-context';
import {
  OrganizationsService,
  type CreateOrganizationInput,
  type OrganizationSummary,
} from './organizations.service';

@Controller('organizations')
@UseGuards(SupabaseAuthGuard, RolesGuard)
export class OrganizationsController {
  constructor(private readonly organizationsService: OrganizationsService) {}

  @Get()
  @Roles('super_admin', 'org_admin')
  list(@CurrentAuth() actor: AuthContext): Promise<OrganizationSummary[]> {
    return this.organizationsService.listOrganizations(actor);
  }

  @Post()
  @Roles('super_admin')
  create(
    @CurrentAuth() actor: AuthContext,
    @Body() body: CreateOrganizationInput,
  ): Promise<OrganizationSummary> {
    return this.organizationsService.createOrganization(actor, body);
  }
}
