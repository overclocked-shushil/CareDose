import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import {
  CurrentAuth,
  DevHeaderAuthGuard,
  Roles,
  RolesGuard,
  type AuthContext,
} from '../auth/auth-context';
import { HandoverService } from '../handover/handover.service';

@Controller('summaries')
@UseGuards(DevHeaderAuthGuard, RolesGuard)
export class SummaryController {
  constructor(private readonly handoverService: HandoverService) {}

  @Post()
  @Roles('nurse_caregiver', 'org_admin')
  summarize(@CurrentAuth() auth: AuthContext, @Body() body: { text: string }) {
    return this.handoverService.summarizeNoteOnDemand(auth, body?.text ?? '');
  }
}
