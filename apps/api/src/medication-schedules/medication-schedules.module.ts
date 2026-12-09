import { Module } from '@nestjs/common';
import { MedicationSchedulesController } from './medication-schedules.controller';
import { MedicationSchedulesService } from './medication-schedules.service';

@Module({
  controllers: [MedicationSchedulesController],
  providers: [MedicationSchedulesService],
  exports: [MedicationSchedulesService],
})
export class MedicationSchedulesModule {}
