import { ArgumentsHost, Catch, ExceptionFilter, HttpException } from '@nestjs/common';

@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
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
