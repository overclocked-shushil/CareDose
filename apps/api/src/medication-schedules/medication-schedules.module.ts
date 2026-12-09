import { Module } from '@nestjs/common';
import { RemindersModule } from '../reminders/reminders.module';
import { MedicationSchedulesController } from './medication-schedules.controller';
import { MedicationSchedulesService } from './medication-schedules.service';

@Module({
  imports: [RemindersModule],
  controllers: [MedicationSchedulesController],
  providers: [MedicationSchedulesService],
  exports: [MedicationSchedulesService],
})
export class MedicationSchedulesModule {}
