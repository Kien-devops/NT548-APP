import { Injectable, HttpException, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import mysql, { RowDataPacket, ResultSetHeader } from 'mysql2/promise';
import { CreateOrderDto, UpdateOrderDto, Order } from './dto/orders.dto';

const columns = 'order_id, customer, total, status, user_id, product_id';
@Injectable()
export class OrdersService implements OnModuleInit, OnModuleDestroy {
  private readonly db = process.env.DB_HOST && process.env.DB_USER && process.env.DB_PASSWORD
    ? mysql.createPool({host:process.env.DB_HOST, port:Number(process.env.DB_PORT || 3306), user:process.env.DB_USER, password:process.env.DB_PASSWORD, database:process.env.DB_NAME || 'nt548', waitForConnections:true, connectionLimit:4})
    : null;
  private readonly orders: Order[] = [
    {order_id:'ORD-9021',customer:'Nguyễn Văn A',total:49.99,status:'COMPLETED'},
    {order_id:'ORD-9022',customer:'Trần Thị B',total:118.5,status:'PROCESSING'},
    {order_id:'ORD-9023',customer:'Lê Văn C',total:35,status:'COMPLETED'}
  ];
  async onModuleInit() {
    if (!this.db) return;
    await this.db.query('CREATE TABLE IF NOT EXISTS orders (order_id VARCHAR(64) PRIMARY KEY, customer VARCHAR(160) NOT NULL, total DECIMAL(12,2) NOT NULL, status VARCHAR(32) NOT NULL, user_id VARCHAR(64) NULL, product_id INT NULL, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP)');
    // Preserve existing data when the service is redeployed.
    const o=this.orders[0];
    await this.db.query('INSERT INTO orders (order_id, customer, total, status) VALUES (?, ?, ?, ?) ON DUPLICATE KEY UPDATE order_id=order_id',[o.order_id,o.customer,o.total,o.status]);
  }
  async onModuleDestroy(){await this.db?.end();}
  private unavailable(): never {throw new HttpException({error:'DATABASE_UNAVAILABLE'},503);}
  private missing(): never {throw new HttpException({error:'NOT_FOUND',...(!this.db?{message:'Không tìm thấy đơn hàng.'}:{})},404);}
  private invalid(message?:string): never {throw new HttpException({error:'VALIDATION_ERROR',...(message?{message}:{})},400);}
  async list() {
    if (!this.db) return this.orders;
    try {const [rows]=await this.db.query<RowDataPacket[]>('SELECT '+columns+' FROM orders ORDER BY created_at DESC');return rows;}catch {return this.unavailable();}
  }
  async find(id:string) {
    if (this.db) {
      let rows:RowDataPacket[];
      try {[rows]=await this.db.query<RowDataPacket[]>('SELECT '+columns+' FROM orders WHERE order_id=?',[id]);}catch{return this.unavailable();}
      return rows[0] || this.missing();
    }
    return this.orders.find(o=>o.order_id===id) || this.missing();
  }
  private async validateDependencies(body:CreateOrderDto, authorization:string) {
    const headers={Accept:'application/json',Authorization:authorization||''};
    for(const [id,url,error] of [[body.user_id,process.env.USER_SERVICE_URL,'USER_NOT_FOUND'],[body.product_id,process.env.PRODUCT_SERVICE_URL,'PRODUCT_NOT_FOUND']] as const){
      if(id && url){
        const response=await fetch(url+'/'+encodeURIComponent(id),{headers});
        if(!response.ok)throw new Error(error);
      }
    }
  }
  async create(body:CreateOrderDto, authorization:string) {
    const {order_id,customer,total,status='PENDING',user_id,product_id}=body||{};
    const numericTotal=Number(total);
    if(!order_id || !customer || !Number.isFinite(numericTotal) || numericTotal<0 || this.orders.some(o=>o.order_id===order_id)) this.invalid('order_id, customer và total hợp lệ là bắt buộc.');
    try{await this.validateDependencies(body,authorization);}catch(error){throw new HttpException({error:error instanceof Error?error.message:'DEPENDENCY_ERROR',message:'User hoặc product không tồn tại.'},400);}
    const order:Order={order_id:String(order_id),customer:String(customer),total:numericTotal,status:String(status),user_id,product_id};
    if(this.db){try{await this.db.query('INSERT INTO orders (order_id, customer, total, status, user_id, product_id) VALUES (?, ?, ?, ?, ?, ?)',[order.order_id,order.customer,order.total,order.status,user_id||null,product_id||null]);}catch{return this.unavailable();}}
    this.orders.push(order);
    return order;
  }
  async update(id:string,body:UpdateOrderDto){
    const {customer,total,status}=body||{};
    const numericTotal=total===undefined?undefined:Number(total);
    if(numericTotal!==undefined&&(!Number.isFinite(numericTotal)||numericTotal<0))this.invalid(this.db?undefined:'total phải là số không âm.');
    if(this.db){
      try{await this.db.query('UPDATE orders SET customer=COALESCE(?, customer), total=COALESCE(?, total), status=COALESCE(?, status) WHERE order_id=?',[customer??null,numericTotal??null,status??null,id]);}catch{return this.unavailable();}
      return this.find(id);
    }
    const order=this.orders.find(o=>o.order_id===id)||this.missing();
    if(customer!==undefined)order.customer=String(customer).trim();
    if(numericTotal!==undefined)order.total=numericTotal;
    if(status!==undefined)order.status=String(status);
    return order;
  }
  async remove(id:string){
    if(this.db){let result:ResultSetHeader;try{[result]=await this.db.query<ResultSetHeader>('DELETE FROM orders WHERE order_id=?',[id]);}catch{return this.unavailable();}if(!result.affectedRows)this.missing();}
    else{const index=this.orders.findIndex(o=>o.order_id===id);if(index<0)this.missing();this.orders.splice(index,1);}
    return {deleted:id};
  }
}
