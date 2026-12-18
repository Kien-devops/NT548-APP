import { useAuth } from '../auth/context/AuthProvider';
export default function Navbar() {
  const { logout } = useAuth();
  return <nav><strong>NT548 Commerce v3</strong><div>
    <a href="/">Tổng quan</a><a href="/products.html">Sản phẩm</a><a href="/orders.html">Đơn hàng</a>
  </div><button className="secondary" onClick={logout}>Đăng xuất</button></nav>;
}

