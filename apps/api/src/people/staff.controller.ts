import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import {
  CurrentAuth,
  Roles,
  RolesGuard,
  SupabaseAuthGuard,
  type AuthContext,
} from '../auth/auth-context';
import {
  StaffService,
  type CreateStaffInput,
  type CreateStaffResponse,
  type EmploymentStatus,
  type StaffDetail,
  type StaffListResponse,
  type StaffRole,
  type UpdateStaffInput,
} from './staff.service';

@Controller('staff')
@UseGuards(SupabaseAuthGuard, RolesGuard)
@Roles('org_admin')
export class StaffController {
  constructor(private readonly staffService: StaffService) {}

  @Post()
  create(
    @CurrentAuth() actor: AuthContext,
    @Body() body: CreateStaffInput,
  ): Promise<CreateStaffResponse> {
    return this.staffService.createStaff(actor, body);
  }

  @Get()
  list(
    @CurrentAuth() actor: AuthContext,
    @Query('search') search?: string,
    @Query('role') role?: StaffRole,
    @Query('status') status?: EmploymentStatus,
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string,
  ): Promise<StaffListResponse> {
    return this.staffService.listStaff(actor, {
      search,
      role,
      status,
      page: page ? Number(page) : undefined,
      pageSize: pageSize ? Number(pageSize) : undefined,
    });
  }

  @Get(':staffId')
  getOne(
    @CurrentAuth() actor: AuthContext,
    @Param('staffId') staffId: string,
  ): Promise<StaffDetail> {
    return this.staffService.getStaffDetail(actor, staffId);
  }

  @Patch(':staffId')
  update(
    @CurrentAuth() actor: AuthContext,
    @Param('staffId') staffId: string,
    @Body() body: UpdateStaffInput,
  ): Promise<StaffDetail> {
    return this.staffService.updateStaff(actor, staffId, body);
  }

  @Patch(':staffId/status')
  setStatus(
    @CurrentAuth() actor: AuthContext,
    @Param('staffId') staffId: string,
    @Body() body: { employmentStatus: EmploymentStatus },
  ): Promise<{ id: string; employmentStatus: EmploymentStatus }> {
    return this.staffService.setStaffStatus(actor, staffId, body?.employmentStatus);
  }
}
