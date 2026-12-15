// The public API retains the existing snake_case field names.
export interface CreateOrderDto {
  order_id?: string;
  customer?: string;
  total?: number | string;
  status?: string;
  user_id?: string;
  product_id?: number;
}
export type UpdateOrderDto = Pick<CreateOrderDto, 'customer' | 'total' | 'status'>;
export interface Order {
  order_id: string;
  customer: string;
  total: number | string;
  status: string;
  user_id?: string;
  product_id?: number;
}
