import { Module } from '@nestjs/common';
import { MedicationReminderService } from './medication-reminder.service';
import { TwilioSmsService } from './twilio-sms.service';

@Module({
  providers: [TwilioSmsService, MedicationReminderService],
  exports: [TwilioSmsService, MedicationReminderService],
})
export class RemindersModule {}
