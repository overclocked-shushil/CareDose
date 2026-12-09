import { Body, Controller, Get, HttpCode, HttpStatus, Post, UseGuards } from '@nestjs/common';
import {
  AllowPendingPasswordChange,
  CurrentAuth,
  Roles,
  RolesGuard,
  SupabaseAuthGuard,
  type AuthContext,
} from './auth-context';
import { LoginIdService, type LoginWithIdResult } from './login-id.service';
import { OtpTestService } from './otp-test.service';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly loginIdService: LoginIdService,
    private readonly otpTestService: OtpTestService = new OtpTestService(),
  ) {}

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

  @Post('otp-test/send')
  @UseGuards(SupabaseAuthGuard, RolesGuard)
  @Roles('super_admin')
  @HttpCode(HttpStatus.OK)
  sendTestOtp(
    @CurrentAuth() auth: AuthContext,
    @Body() body: { mobileNumber?: string },
  ) {
    return this.otpTestService.sendTestOtp(auth.userId, body?.mobileNumber);
  }

  @Post('otp-test/verify')
  @UseGuards(SupabaseAuthGuard, RolesGuard)
  @Roles('super_admin')
  @HttpCode(HttpStatus.OK)
  verifyTestOtp(
    @CurrentAuth() auth: AuthContext,
    @Body() body: { mobileNumber?: string; otp?: string },
  ) {
    return this.otpTestService.verifyTestOtp(auth.userId, body?.mobileNumber, body?.otp);
  }
}
