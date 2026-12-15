import 'reflect-metadata';
import { ArgumentsHost, Catch, ExceptionFilter, HttpException } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { trace } from '@opentelemetry/api';
import { AppModule } from './app.module';

@Catch()
class ApiExceptionFilter implements ExceptionFilter {
  catch(exception:unknown, host:ArgumentsHost){
    const res=host.switchToHttp().getResponse();
    if(exception instanceof HttpException){
      const status=exception.getStatus(), body=exception.getResponse();
      if(typeof body==='object' && 'error' in body && !('statusCode' in body))return res.status(status).json(body);
      if(status===404)return res.status(404).json({error:'NOT_FOUND',message:'Endpoint không tồn tại.'});
      return res.status(status).json({error:'VALIDATION_ERROR',message:typeof body==='string'?body:exception.message});
    }
    console.error('[ORDER] Unhandled error:',exception);
    return res.status(500).json({error:'INTERNAL_ERROR',message:'Dịch vụ đơn hàng gặp lỗi.'});
  }
}
export async function createApp(){
  const app=await NestFactory.create<NestExpressApplication>(AppModule,{bodyParser:false,logger:['error','warn']});
  app.disable('x-powered-by');
  app.enableCors();
  app.useBodyParser('json',{limit:'32kb'});
  app.use((req:any,res:any,next:()=>void)=>{
    const started=process.hrtime.bigint();
    const context=trace.getActiveSpan()?.spanContext();
    res.on('finish',()=>{
      if(req.path==='/health'||req.path==='/api/orders/health')return;
      console.log(JSON.stringify({service:'order-service',environment:process.env.ENVIRONMENT||'prod',level:res.statusCode>=500?'ERROR':res.statusCode>=400?'WARN':'INFO',method:req.method,route:req.route?.path||req.path,status_code:res.statusCode,duration_ms:Number(process.hrtime.bigint()-started)/1e6,trace_id:context?.traceId||null,span_id:context?.spanId||null}));
    });
    next();
  });
  app.useGlobalFilters(new ApiExceptionFilter());
  return app;
}
async function bootstrap(){
  const app=await createApp();
  await app.listen(Number(process.env.PORT||5003),'0.0.0.0');
  console.log('[ORDER] NestJS listening on port '+(process.env.PORT||5003));
}
if(require.main===module)bootstrap().catch(error=>{console.error('[ORDER] Startup failed',error);process.exit(1);});
