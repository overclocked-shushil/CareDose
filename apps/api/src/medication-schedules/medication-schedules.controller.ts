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
import {
  MedicationSchedulesService,
  type CreateMedicationScheduleInput,
  type UpdateMedicationScheduleInput,
} from './medication-schedules.service';
import { MedicationReminderService } from '../reminders/medication-reminder.service';

@Controller('medication-schedules')
@UseGuards(SupabaseAuthGuard, RolesGuard)
@Roles('org_admin')
export class MedicationSchedulesController {
  constructor(
    private readonly schedulesService: MedicationSchedulesService,
    private readonly reminderService: MedicationReminderService,
  ) {}

  @Post('reminders/run')
  runDueReminders() {
    return this.reminderService.processDueReminders();
  }

  @Get('demo-alert/recipients-count')
  getDemoAlertRecipientCount(@CurrentAuth() auth: AuthContext) {
    return this.schedulesService.getDemoAlertRecipientCount(auth);
  }

  @Post('demo-alert')
  sendDemoNurseAlert(@CurrentAuth() auth: AuthContext) {
    return this.schedulesService.sendDemoNurseAlert(auth);
  }

  @Get()
  listSchedules(
    @CurrentAuth() auth: AuthContext,
    @Query('healthId') healthId?: string,
    @Query('status') status?: string,
    @Query('window') window?: string,
    @Query('search') search?: string,
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string,
  ) {
    return this.schedulesService.listSchedules(auth, {
      healthId,
      status,
      window,
      search,
      page: page ? Number.parseInt(page, 10) : undefined,
      pageSize: pageSize ? Number.parseInt(pageSize, 10) : undefined,
    });
  }

  @Get(':id')
  getScheduleDetail(@CurrentAuth() auth: AuthContext, @Param('id') id: string) {
    return this.schedulesService.getScheduleDetail(auth, id);
  }

  @Post()
  createSchedule(
    @CurrentAuth() auth: AuthContext,
    @Body() body: CreateMedicationScheduleInput,
  ) {
    return this.schedulesService.createSchedule(auth, body);
  }

  @Patch(':id')
  updateSchedule(
    @CurrentAuth() auth: AuthContext,
    @Param('id') id: string,
    @Body() body: UpdateMedicationScheduleInput,
  ) {
    return this.schedulesService.updateSchedule(auth, id, body);
  }

  @Patch(':id/status')
  setScheduleStatus(
    @CurrentAuth() auth: AuthContext,
    @Param('id') id: string,
    @Body() body: { isActive: boolean; reason?: string },
  ) {
    return this.schedulesService.setScheduleStatus(auth, id, body);
  }
}
