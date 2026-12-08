import { Module } from '@nestjs/common';
import { AccountsController } from './accounts.controller';
import { AccountsService } from './accounts.service';
import { AuthController } from './auth.controller';
import { LoginIdService } from './login-id.service';
import { OrganizationsController } from './organizations.controller';

@Module({
  controllers: [AuthController, AccountsController, OrganizationsController],
  providers: [LoginIdService, AccountsService],
  exports: [LoginIdService, AccountsService],
})
export class AuthModule {}
