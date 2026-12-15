import { AuthProvider } from './auth/context/AuthProvider';
import ProtectedRoute from './auth/components/ProtectedRoute';
import LoginPage from './auth/pages/LoginPage';
import RegisterPage from './auth/pages/RegisterPage';
import DashboardPage from './features/dashboard/pages/DashboardPage';
import ProductsPage from './features/products/pages/ProductsPage';
import OrdersPage from './features/orders/pages/OrdersPage';

export default function App() {
  const page = location.pathname.split('/').pop()?.replace('.html','') || 'index';
  const Page = page === 'products' ? ProductsPage : page === 'orders' ? OrdersPage : DashboardPage;
  return <AuthProvider>
    {page === 'login' ? <LoginPage/> : page === 'register' ? <RegisterPage/> : <ProtectedRoute><Page/></ProtectedRoute>}
  </AuthProvider>;
}
