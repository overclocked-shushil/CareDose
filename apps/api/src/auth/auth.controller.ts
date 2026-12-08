import { Body, Controller, Get, HttpCode, HttpStatus, Post, UseGuards } from '@nestjs/common';
import {
  AllowPendingPasswordChange,
  CurrentAuth,
  SupabaseAuthGuard,
  type AuthContext,
} from './auth-context';
import { LoginIdService, type LoginWithIdResult } from './login-id.service';

@Controller('auth')
export class AuthController {
  constructor(private readonly loginIdService: LoginIdService) {}

  @Post('login')
  @HttpCode(HttpStatus.OK)
  login(
    @Body() body: { loginId?: string; password?: string },
  ): Promise<LoginWithIdResult> {
    return this.loginIdService.authenticateWithLoginId(body?.loginId, body?.password);
  }

  @Get('me')
  @UseGuards(SupabaseAuthGuard)
  @AllowPendingPasswordChange()
  me(@CurrentAuth() auth: AuthContext): AuthContext {
    return auth;
  }

  @Post('change-password')
  @UseGuards(SupabaseAuthGuard)
  @AllowPendingPasswordChange()
  @HttpCode(HttpStatus.OK)
  changePassword(
    @CurrentAuth() auth: AuthContext,
    @Body() body: { newPassword?: string },
  ): Promise<{ userId: string; mustChangePassword: false }> {
    return this.loginIdService.changeFirstLoginPassword(auth, body?.newPassword);
  }
}
