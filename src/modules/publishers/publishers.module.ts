import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { PublishersController } from './publishers.controller.js';
import { PublishersService } from './publishers.service.js';

@Module({
  imports: [AuthModule],
  controllers: [PublishersController],
  providers: [PublishersService],
})
export class PublishersModule {}
