import { useEffect } from 'react';
import { useAuth } from '../context/AuthProvider';

export default function ProtectedRoute({ children }) {
  const { isAuthenticated, logout } = useAuth();
  useEffect(() => { if (!isAuthenticated) logout(); }, [isAuthenticated, logout]);
  return isAuthenticated ? children : null;
}
