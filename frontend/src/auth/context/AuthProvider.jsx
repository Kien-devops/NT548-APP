import { createContext, useContext } from 'react';
import { getAccessToken, endSession, saveSession } from '../session';
import { login as loginApi, register as registerApi } from '../api/authApi';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  async function login(credentials, remember) {
    const data = await loginApi(credentials);
    if (!data.access_token) throw new Error('Không nhận được access token');
    saveSession(data, remember);
    location.assign('/');
  }
  return <AuthContext.Provider value={{
    isAuthenticated: Boolean(getAccessToken()),
    login, register: registerApi, logout: endSession
  }}>{children}</AuthContext.Provider>;
}
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('AuthProvider is required');
  return context;
}
