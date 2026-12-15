import { Controller, Get } from '@nestjs/common';

@Controller()
export class HealthController {
  @Get(['health','api/orders/health'])
  health(){return {status:'healthy',service:'order-service',port:Number(process.env.PORT||5003)};}
}
