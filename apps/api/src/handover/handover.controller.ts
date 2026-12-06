import { Body, Controller, Get, Param, Post, Put, Query, UseGuards } from '@nestjs/common';
import type { ShiftWindow } from '@caredose/shared';
import {
  CurrentAuth,
  DevHeaderAuthGuard,
  Roles,
  RolesGuard,
  type AuthContext,
} from '../auth/auth-context';
import { HandoverService } from './handover.service';

@Controller('handovers')
@UseGuards(DevHeaderAuthGuard, RolesGuard)
export class HandoverController {
  constructor(private readonly handoverService: HandoverService) {}

  @Get()
  @Roles('nurse_caregiver', 'org_admin', 'patient_family')
  list(
    @CurrentAuth() auth: AuthContext,
    @Query('shift') shiftWindow?: ShiftWindow,
    @Query('date') shiftDate?: string,
  ) {
    return this.handoverService.listDrafts(auth, { shiftWindow, shiftDate });
  }

  @Get('settings/org')
  @Roles('nurse_caregiver', 'org_admin')
  getOrgSettings(@CurrentAuth() auth: AuthContext) {
    return this.handoverService.getOrgSettings(auth);
  }

  @Put('settings/org')
  @Roles('org_admin')
  updateOrgSettings(
    @CurrentAuth() auth: AuthContext,
    @Body()
    body: {
      slmEnabled?: boolean;
      familyVisibleUpdates?: boolean;
      shiftStartHoursIst?: [number, number, number];
    },
  ) {
    return this.handoverService.updateOrgSettings(auth, body);
  }

  @Get('audit/org')
  @Roles('org_admin')
  getOrgAudit(@CurrentAuth() auth: AuthContext) {
    return this.handoverService.getAuditLog(auth);
  }

  @Get('alerts/org')
  @Roles('org_admin', 'nurse_caregiver')
  getOrgAlerts(@CurrentAuth() auth: AuthContext) {
    return this.handoverService.getAlerts(auth);
  }

  @Get('platform/monitoring')
  @Roles('super_admin')
  getPlatformMonitoring(@CurrentAuth() auth: AuthContext) {
    return this.handoverService.getPlatformOverview(auth);
  }

  @Put('platform/config')
  @Roles('super_admin')
  setGlobalConfig(@CurrentAuth() auth: AuthContext, @Body() body: { slmEnabled: boolean }) {
    return this.handoverService.setGlobalSlmEnabled(auth, Boolean(body.slmEnabled));
  }

  @Get(':id')
  @Roles('nurse_caregiver', 'org_admin', 'patient_family')
  getOne(@CurrentAuth() auth: AuthContext, @Param('id') id: string) {
    return this.handoverService.getDraftById(auth, id);
  }

  @Post('generate')
  @Roles('nurse_caregiver', 'org_admin')
  generate(
    @CurrentAuth() auth: AuthContext,
    @Body() body: { shiftWindow?: ShiftWindow; shiftDate?: string },
  ) {
    return this.handoverService.generateDraft(auth, body ?? {});
  }

  @Post(':id/review')
  @Roles('nurse_caregiver')
  review(
    @CurrentAuth() auth: AuthContext,
    @Param('id') id: string,
    @Body()
    body: {
      entries?: Array<{
        residentId: string;
        observationSummary?: string;
        familyVisibleText?: string;
      }>;
      note?: string;
    },
  ) {
    return this.handoverService.reviewDraft(auth, id, body ?? {});
  }

  @Post(':id/acknowledge')
  @Roles('nurse_caregiver')
  acknowledge(@CurrentAuth() auth: AuthContext, @Param('id') id: string) {
    return this.handoverService.acknowledgeDraft(auth, id);
  }
}
