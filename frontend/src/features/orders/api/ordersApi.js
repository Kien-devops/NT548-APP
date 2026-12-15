import { api } from '../../../api/httpClient';
export const list = () => api('orders');
export const create = data => api('orders', 'POST', data);
export const update = (id, data) => api('orders/' + encodeURIComponent(id), 'PUT', data);
export const remove = id => api('orders/' + encodeURIComponent(id), 'DELETE');
