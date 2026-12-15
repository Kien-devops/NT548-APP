import { useState } from 'react';
import { useAuth } from '../context/AuthProvider';

export default function AuthForm({register=false}) {
  const auth = useAuth();
  const [error,setError]=useState(''),[busy,setBusy]=useState(false);
  async function submit(e) {
    e.preventDefault();setBusy(true);setError('');
    const f=Object.fromEntries(new FormData(e.currentTarget));
    try {
      if (register) {
        await auth.register({name:f.name,email:f.email,password:f.password});
        location.assign('/login.html');
        return;
      }
      await auth.login({email:f.email,password:f.password}, Boolean(f.remember));
    }catch(err){setError(err.message);}finally{setBusy(false);}
  }
  return <main className="auth"><section className="hero"><span>NT548 · COMMERCE CONSOLE</span><h1>Quản lý cửa hàng nhẹ nhàng hơn.</h1><p>Theo dõi sản phẩm, đơn hàng và hoạt động kinh doanh trong một không gian trực quan.</p></section><form className="panel authform" onSubmit={submit}><h2>{register?'Đăng ký tài khoản':'Đăng nhập tài khoản'}</h2>{register&&<label>Họ tên<input name="name" required/></label>}<label>Email<input name="email" type="email" required/></label><label>Mật khẩu<input name="password" type="password" required/></label>{!register&&<label className="check"><input name="remember" type="checkbox"/> Duy trì đăng nhập</label>}{error&&<p role="alert" className="error">{error}</p>}<button disabled={busy}>{busy?'Đang xử lý...':register?'Đăng ký':'Đăng nhập'}</button><a href={register?'/login.html':'/register.html'}>{register?'Đã có tài khoản? Đăng nhập':'Chưa có tài khoản? Đăng ký'}</a></form></main>;
}
