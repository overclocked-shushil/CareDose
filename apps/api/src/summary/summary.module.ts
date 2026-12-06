import { Module } from '@nestjs/common';
import { HandoverModule } from '../handover/handover.module';
import { SummaryController } from './summary.controller';

@Module({
  imports: [HandoverModule],
  controllers: [SummaryController],
})
export class SummaryModule {}
