import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import type { MedicationStatus } from '@caredose/shared';
import {
  CurrentAuth,
  Roles,
  RolesGuard,
  SupabaseAuthGuard,
  type AuthContext,
} from '../auth/auth-context';
import { NurseService } from './nurse.service';

@Controller('nurse')
@UseGuards(SupabaseAuthGuard, RolesGuard)
@Roles('nurse_caregiver', 'org_admin')
export class NurseController {
  constructor(private readonly nurseService: NurseService) {}

  @Get('dashboard')
  getDashboard(@CurrentAuth() auth: AuthContext) {
    return this.nurseService.getDashboard(auth);
  }

  @Get('residents')
  getResidents(
    @CurrentAuth() auth: AuthContext,
    @Query('search') search?: string,
    @Query('status') status?: string,
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string,
  ) {
    return this.nurseService.getResidents(auth, {
      search,
      status,
      page: page ? Number.parseInt(page, 10) : undefined,
      pageSize: pageSize ? Number.parseInt(pageSize, 10) : undefined,
    });
  }

  @Get('residents/:healthId')
  getResidentDetail(
    @CurrentAuth() auth: AuthContext,
    @Param('healthId') healthId: string,
  ) {
    return this.nurseService.getResidentDetail(auth, healthId);
  }

  @Get('mar')
  getMarSchedule(
    @CurrentAuth() auth: AuthContext,
    @Query('search') search?: string,
    @Query('status') status?: string,
    @Query('date') date?: string,
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string,
  ) {
    return this.nurseService.getMarSchedule(auth, {
      search,
      status,
      date,
      page: page ? Number.parseInt(page, 10) : undefined,
      pageSize: pageSize ? Number.parseInt(pageSize, 10) : undefined,
    });
  }

  @Post('mar/:scheduleId/events')
  recordMarEvent(
    @CurrentAuth() auth: AuthContext,
    @Param('scheduleId') scheduleId: string,
    @Body() body: { status: MedicationStatus; operationalNotes?: string },
  ) {
    return this.nurseService.recordMarEvent(auth, scheduleId, body);
  }

  @Get('shifts')
  getShifts(@CurrentAuth() auth: AuthContext) {
    return this.nurseService.getShifts(auth);
  }

  @Get('alerts')
  getAlerts(
    @CurrentAuth() auth: AuthContext,
    @Query('category') category?: string,
    @Query('status') status?: string,
  ) {
    return this.nurseService.getAlerts(auth, { category, status });
  }

  @Post('alerts/:alertId/acknowledge')
  acknowledgeAlert(
    @CurrentAuth() auth: AuthContext,
    @Param('alertId') alertId: string,
  ) {
    return this.nurseService.acknowledgeAlert(auth, alertId);
  }

  @Get('inventory')
  getInventory(@CurrentAuth() auth: AuthContext) {
    return this.nurseService.getInventory(auth);
  }
}
