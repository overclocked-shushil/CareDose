import { Module } from '@nestjs/common';
import { AccountsController } from './accounts.controller';
import { AccountsService } from './accounts.service';
import { AuthController } from './auth.controller';
import { LoginIdService } from './login-id.service';
import { OrganizationsController } from './organizations.controller';
import { OrganizationsService } from './organizations.service';

@Module({
  controllers: [AuthController, AccountsController, OrganizationsController],
  providers: [LoginIdService, AccountsService, OrganizationsService],
  exports: [LoginIdService, AccountsService, OrganizationsService],
})
export class AuthModule {}
