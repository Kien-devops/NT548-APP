import { Body, Controller, Delete, Get, Headers, Param, Post, Put, UseGuards } from '@nestjs/common';
import { OrdersService } from './orders.service';
import { AuthGuard } from './auth.guard';
import { CreateOrderDto, UpdateOrderDto } from './orders.dto';

@Controller()
export class HealthController {
  @Get(['health','api/orders/health'])
  health(){return {status:'healthy',service:'order-service',port:Number(process.env.PORT||5003)};}
}
@Controller('api/orders')
@UseGuards(AuthGuard)
export class OrdersController {
  constructor(private readonly orders:OrdersService){}
  @Get() list(){return this.orders.list();}
  @Get(':orderId') find(@Param('orderId') id:string){return this.orders.find(id);}
  @Post() create(@Body() body:CreateOrderDto,@Headers('authorization') authorization:string){return this.orders.create(body,authorization);}
  @Put(':orderId') update(@Param('orderId') id:string,@Body() body:UpdateOrderDto){return this.orders.update(id,body);}
  @Delete(':orderId') remove(@Param('orderId') id:string){return this.orders.remove(id);}
}
