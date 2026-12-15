import { api } from '../../api/httpClient';
export const login = credentials => api('users/login', 'POST', credentials);
export const register = details => api('users/register', 'POST', details);
export const getCurrentUser = () => api('users/me');
