import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PatientsController } from './patients.controller';
import { PatientsService } from './patients.service';
import { StaffController } from './staff.controller';
import { StaffService } from './staff.service';

@Module({
  imports: [AuthModule],
  controllers: [PatientsController, StaffController],
  providers: [PatientsService, StaffService],
  exports: [PatientsService, StaffService],
})
export class PeopleModule {}
