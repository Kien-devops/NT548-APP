import { Module } from '@nestjs/common';
import { HealthController, OrdersController } from './orders.controller';
import { OrdersService } from './orders.service';
import { AuthGuard } from './auth.guard';

@Module({controllers:[HealthController,OrdersController],providers:[OrdersService,AuthGuard]})
export class AppModule {}
