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
import type { AccountType } from '@caredose/shared';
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
  type CreateAccountResponse,
  type ManagedAccountSummary,
  type UpdateAccountInput,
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
  ): Promise<CreateAccountResponse> {
    return this.accountsService.createAccount(actor, body);
  }

  @Get()
  list(
    @CurrentAuth() actor: AuthContext,
    @Query('organizationId') organizationId?: string,
    @Query('accountType') accountType?: AccountType,
    @Query('status') status?: 'active' | 'inactive' | 'pending',
    @Query('search') search?: string,
  ): Promise<ManagedAccountSummary[]> {
    return this.accountsService.listManagedAccounts(actor, {
      organizationId,
      accountType,
      status,
      search,
    });
  }

  @Get(':userId')
  getOne(
    @CurrentAuth() actor: AuthContext,
    @Param('userId') userId: string,
  ): Promise<ManagedAccountSummary> {
    return this.accountsService.getAccountDetails(actor, userId);
  }

  @Patch(':userId')
  update(
    @CurrentAuth() actor: AuthContext,
    @Param('userId') userId: string,
    @Body() body: UpdateAccountInput,
  ): Promise<ManagedAccountSummary> {
    return this.accountsService.updateAccount(actor, userId, body);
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
    @Body() body?: { password?: string },
  ): Promise<{ userId: string; updated: true; temporaryPassword: string }> {
    return this.accountsService.resetAccountPassword(actor, userId, body?.password);
  }
}
