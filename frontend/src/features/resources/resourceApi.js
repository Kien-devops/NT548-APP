import * as products from '../products/api/productsApi';
import * as orders from '../orders/api/ordersApi';
import { getCurrentUser } from '../../auth/api/authApi';
export const resources = {
  products, orders,
  users: { list: async () => [await getCurrentUser()] }
};
