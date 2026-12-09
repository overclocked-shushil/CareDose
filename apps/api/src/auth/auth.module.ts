import { Module } from '@nestjs/common';
import { AccountsController } from './accounts.controller';
import { AccountsService } from './accounts.service';
import { AuthController } from './auth.controller';
import { LoginIdService } from './login-id.service';
import { OrganizationsController } from './organizations.controller';
import { OrganizationsService } from './organizations.service';
import { OtpTestService } from './otp-test.service';

@Module({
  controllers: [AuthController, AccountsController, OrganizationsController],
  providers: [LoginIdService, AccountsService, OrganizationsService, OtpTestService],
  exports: [LoginIdService, AccountsService, OrganizationsService, OtpTestService],
})
export class AuthModule {}
