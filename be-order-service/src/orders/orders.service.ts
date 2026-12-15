import { Injectable, HttpException } from '@nestjs/common';
import { Prisma, Order as DbOrder } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateOrderDto, UpdateOrderDto, Order } from './dto/orders.dto';

@Injectable()
export class OrdersService {
  constructor(private readonly prisma: PrismaService) {}
  private get db() { return this.prisma.client; }

  // In-memory fixtures are used only by local development and contract tests.
  private readonly orders: Order[] = [
    {order_id:'ORD-9021',customer:'Nguyễn Văn A',total:49.99,status:'COMPLETED'},
    {order_id:'ORD-9022',customer:'Trần Thị B',total:118.5,status:'PROCESSING'},
    {order_id:'ORD-9023',customer:'Lê Văn C',total:35,status:'COMPLETED'}
  ];

  private toApi(row: DbOrder) {
    return {
      order_id: row.orderId, customer: row.customer, total: row.total.toFixed(2),
      status: row.status, user_id: row.userId, product_id: row.productId,
    };
  }
  private unavailable(): never {throw new HttpException({error:'DATABASE_UNAVAILABLE'},503);}
  private missing(): never {throw new HttpException({error:'NOT_FOUND',...(!this.db?{message:'Không tìm thấy đơn hàng.'}:{})},404);}
  private invalid(message?:string): never {throw new HttpException({error:'VALIDATION_ERROR',...(message?{message}:{})},400);}
  private databaseError(error: unknown): never {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === 'P2002') this.invalid('Mã đơn hàng đã tồn tại.');
      if (error.code === 'P2025') this.missing();
    }
    return this.unavailable();
  }
  async list() {
    if (!this.db) return this.orders;
    try { return (await this.db.order.findMany({orderBy:{createdAt:'desc'}})).map(row=>this.toApi(row)); }
    catch(error) { return this.databaseError(error); }
  }
  async find(id:string) {
    if (!this.db) return this.orders.find(o=>o.order_id===id) || this.missing();
    let row: DbOrder | null;
    try { row = await this.db.order.findUnique({where:{orderId:id}}); }
    catch(error) { return this.databaseError(error); }
    return row ? this.toApi(row) : this.missing();
  }
  private async validateDependencies(body:CreateOrderDto, authorization:string) {
    const headers={Accept:'application/json',Authorization:authorization||''};
    for(const [id,url,error] of [[body.user_id,process.env.USER_SERVICE_URL,'USER_NOT_FOUND'],[body.product_id,process.env.PRODUCT_SERVICE_URL,'PRODUCT_NOT_FOUND']] as const){
      if(id && url){
        const response=await fetch(url+'/'+encodeURIComponent(id),{headers,signal:AbortSignal.timeout(5000)});
        if(!response.ok)throw new Error(error);
      }
    }
  }
  async create(body:CreateOrderDto, authorization:string) {
    const {order_id,customer,total,status='PENDING',user_id,product_id}=body||{};
    const numericTotal=Number(total);
    if(!order_id || !customer || total==null || !Number.isFinite(numericTotal) || numericTotal<0 || (!this.db && this.orders.some(o=>o.order_id===order_id))) this.invalid('order_id, customer và total hợp lệ là bắt buộc.');
    try{await this.validateDependencies(body,authorization);}catch(error){throw new HttpException({error:error instanceof Error?error.message:'DEPENDENCY_ERROR',message:'User hoặc product không tồn tại.'},400);}
    const order:Order={order_id:String(order_id),customer:String(customer),total:numericTotal,status:String(status),user_id,product_id};
    if(this.db){
      try {await this.db.order.create({data:{orderId:order.order_id,customer:order.customer,total:numericTotal,status:order.status,userId:user_id??null,productId:product_id??null}});}
      catch(error){return this.databaseError(error);}
    } else this.orders.push(order);
    return order;
  }
  async update(id:string,body:UpdateOrderDto){
    const {customer,total,status}=body||{};
    const numericTotal=total==null?undefined:Number(total);
    if(numericTotal!==undefined&&(!Number.isFinite(numericTotal)||numericTotal<0))this.invalid(this.db?undefined:'total phải là số không âm.');
    if(this.db){
      try{
        const row=await this.db.order.update({where:{orderId:id},data:{customer:customer??undefined,total:numericTotal,status:status??undefined}});
        return this.toApi(row);
      }catch(error){return this.databaseError(error);}
    }
    const order=this.orders.find(o=>o.order_id===id)||this.missing();
    if(customer!==undefined)order.customer=String(customer).trim();
    if(numericTotal!==undefined)order.total=numericTotal;
    if(status!==undefined)order.status=String(status);
    return order;
  }
  async remove(id:string){
    if(this.db){try{await this.db.order.delete({where:{orderId:id}});}catch(error){return this.databaseError(error);}}
    else{const index=this.orders.findIndex(o=>o.order_id===id);if(index<0)this.missing();this.orders.splice(index,1);}
    return {deleted:id};
  }
}
