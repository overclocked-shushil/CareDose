import { Controller, Get, UseGuards } from '@nestjs/common';
import { CurrentAuth, SupabaseAuthGuard, type AuthContext } from './auth-context';

@Controller('auth')
@UseGuards(SupabaseAuthGuard)
export class AuthController {
  @Get('me')
  me(@CurrentAuth() auth: AuthContext): AuthContext {
    return auth;
  }
}
