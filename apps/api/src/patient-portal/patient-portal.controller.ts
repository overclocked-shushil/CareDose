import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  CurrentAuth,
  Roles,
  RolesGuard,
  SupabaseAuthGuard,
  type AuthContext,
} from '../auth/auth-context';
import { PatientPortalService } from './patient-portal.service';

@Controller('patient')
@UseGuards(SupabaseAuthGuard, RolesGuard)
@Roles('patient_family')
export class PatientPortalController {
  constructor(private readonly patientPortalService: PatientPortalService) {}

  @Get('dashboard')
  getDashboard(@CurrentAuth() auth: AuthContext) {
    return this.patientPortalService.getDashboard(auth);
  }

  @Get('history')
  getHistory(
    @CurrentAuth() auth: AuthContext,
    @Query('search') search?: string,
    @Query('status') status?: string,
    @Query('fromDate') fromDate?: string,
    @Query('toDate') toDate?: string,
  ) {
    return this.patientPortalService.getHistory(auth, {
      search,
      status,
      fromDate,
      toDate,
    });
  }

  @Get('updates')
  getUpdates(
    @CurrentAuth() auth: AuthContext,
    @Query('search') search?: string,
    @Query('category') category?: string,
    @Query('date') date?: string,
  ) {
    return this.patientPortalService.getUpdates(auth, { search, category, date });
  }

  @Get('notifications')
  getNotifications(@CurrentAuth() auth: AuthContext) {
    return this.patientPortalService.getNotifications(auth);
  }

  @Patch('notifications/:id/read')
  setNotificationRead(
    @CurrentAuth() auth: AuthContext,
    @Param('id') id: string,
    @Body() body: { read: boolean },
  ) {
    return this.patientPortalService.setNotificationRead(auth, id, Boolean(body?.read));
  }

  @Post('notifications/read-all')
  markAllNotificationsRead(@CurrentAuth() auth: AuthContext) {
    return this.patientPortalService.markAllNotificationsRead(auth);
  }
}
