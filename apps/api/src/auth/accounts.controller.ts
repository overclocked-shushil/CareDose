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
} from './auth-context';
import {
  AccountsService,
  type CreateAccountInput,
  type ManagedAccountSummary,
} from './accounts.service';

@Controller('accounts')
@UseGuards(SupabaseAuthGuard, RolesGuard)
@Roles('super_admin', 'org_admin')
export class AccountsController {
  constructor(private readonly accountsService: AccountsService) {}

  @Post()
  create(
    @CurrentAuth() actor: AuthContext,
    @Body() body: CreateAccountInput,
  ): Promise<ManagedAccountSummary> {
    return this.accountsService.createAccount(actor, body);
  }

  @Get()
  list(
    @CurrentAuth() actor: AuthContext,
    @Query('organizationId') organizationId?: string,
  ): Promise<ManagedAccountSummary[]> {
    return this.accountsService.listManagedAccounts(actor, organizationId);
  }

  @Patch(':userId/status')
  setStatus(
    @CurrentAuth() actor: AuthContext,
    @Param('userId') userId: string,
    @Body() body: { isActive: boolean },
  ): Promise<{ userId: string; isActive: boolean }> {
    return this.accountsService.setAccountStatus(actor, userId, Boolean(body?.isActive));
  }

  @Post(':userId/reset-password')
  resetPassword(
    @CurrentAuth() actor: AuthContext,
    @Param('userId') userId: string,
    @Body() body: { password: string },
  ): Promise<{ userId: string; updated: true }> {
    return this.accountsService.resetAccountPassword(actor, userId, body?.password);
  }
}
