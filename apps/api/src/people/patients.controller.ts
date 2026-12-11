import { Body, Controller, Get, Header, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import {
  CurrentAuth,
  Roles,
  RolesGuard,
  SupabaseAuthGuard,
  type AuthContext,
} from '../auth/auth-context';
import {
  PatientsService,
  type CreatePatientInput,
  type PatientDetail,
  type PatientListResponse,
  type PatientStatus,
  type UpdatePatientInput,
} from './patients.service';

@Controller('patients')
@UseGuards(SupabaseAuthGuard, RolesGuard)
export class PatientsController {
  constructor(private readonly patientsService: PatientsService) {}

  @Post()
  @Roles('org_admin')
  create(
    @CurrentAuth() actor: AuthContext,
    @Body() body: CreatePatientInput,
  ): Promise<PatientDetail> {
    return this.patientsService.createPatient(actor, body);
  }

  @Get()
  @Roles('org_admin', 'nurse_caregiver')
  list(
    @CurrentAuth() actor: AuthContext,
    @Query('search') search?: string,
    @Query('status') status?: PatientStatus,
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string,
  ): Promise<PatientListResponse> {
    return this.patientsService.listPatients(actor, {
      search,
      status,
      page: page ? Number(page) : undefined,
      pageSize: pageSize ? Number(pageSize) : undefined,
    });
  }

  @Get(':healthId')
  @Roles('org_admin', 'nurse_caregiver')
  getOne(
    @CurrentAuth() actor: AuthContext,
    @Param('healthId') healthId: string,
  ): Promise<PatientDetail> {
    return this.patientsService.getPatientDetail(actor, healthId);
  }

  @Patch(':healthId')
  @Roles('org_admin')
  update(
    @CurrentAuth() actor: AuthContext,
    @Param('healthId') healthId: string,
    @Body() body: UpdatePatientInput,
  ): Promise<PatientDetail> {
    return this.patientsService.updatePatient(actor, healthId, body);
  }

  @Patch(':healthId/status')
  @Roles('org_admin')
  setStatus(
    @CurrentAuth() actor: AuthContext,
    @Param('healthId') healthId: string,
    @Body() body: { patientStatus: PatientStatus },
  ): Promise<{ healthId: string; patientStatus: PatientStatus }> {
    return this.patientsService.setPatientStatus(actor, healthId, body?.patientStatus);
  }

  @Post(':healthId/provision-account')
  @Roles('org_admin')
  @Header('Cache-Control', 'no-store, no-cache, must-revalidate, private')
  @Header('Pragma', 'no-cache')
  provisionAccount(
    @CurrentAuth() actor: AuthContext,
    @Param('healthId') healthId: string,
  ) {
    return this.patientsService.provisionPatientAccount(actor, healthId);
  }

  @Patch(':healthId/account-status')
  @Roles('org_admin')
  setAccountStatus(
    @CurrentAuth() actor: AuthContext,
    @Param('healthId') healthId: string,
    @Body() body: { isActive: boolean },
  ) {
    return this.patientsService.setPatientAccountStatus(actor, healthId, Boolean(body?.isActive));
  }

  @Post(':healthId/reset-password')
  @Roles('org_admin')
  @Header('Cache-Control', 'no-store, no-cache, must-revalidate, private')
  @Header('Pragma', 'no-cache')
  resetPassword(
    @CurrentAuth() actor: AuthContext,
    @Param('healthId') healthId: string,
  ) {
    return this.patientsService.resetPatientAccountPassword(actor, healthId);
  }
}
