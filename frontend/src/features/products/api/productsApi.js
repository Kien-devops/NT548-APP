import { api } from '../../../api/httpClient';
export const list = () => api('products');
export const create = data => api('products', 'POST', data);
export const update = (id, data) => api('products/' + encodeURIComponent(id), 'PUT', data);
export const remove = id => api('products/' + encodeURIComponent(id), 'DELETE');
