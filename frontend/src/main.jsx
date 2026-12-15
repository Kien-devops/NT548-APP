import React, {useState, useEffect} from 'react';
import {createRoot} from 'react-dom/client';
import './react.css';

const tokenKey = 'nt548_access_token', userKey = 'nt548_current_user';
const token = () => sessionStorage.getItem(tokenKey) || localStorage.getItem(tokenKey);
function logout() { for (const s of [sessionStorage, localStorage]) {s.removeItem(tokenKey);s.removeItem(userKey);} location.replace('/login.html'); }
async function api(path, method='GET', body) {
  const headers = {Accept:'application/json'};
  if (body !== undefined) headers['Content-Type']='application/json';
  if (token()) headers.Authorization='Bearer '+token();
  const r=await fetch('/api/'+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body)});
  const data=await r.json().catch(()=>({}));
  if (!r.ok) {if ([401,403].includes(r.status) && !['users/login','users/register'].includes(path)) logout(); throw new Error(data.message || data.error || 'HTTP '+r.status);}
  return data;
}
const page = location.pathname.split('/').pop()?.replace('.html','') || 'index';
const money = v => Number(v).toLocaleString('en-US',{style:'currency',currency:'USD'});
function Auth({register=false}) {
  const [error,setError]=useState(''),[busy,setBusy]=useState(false);
  async function submit(e) {
    e.preventDefault();setBusy(true);setError('');
    const f=Object.fromEntries(new FormData(e.currentTarget));
    try {
      if(register){await api('users/register','POST',{name:f.name,email:f.email,password:f.password});location.assign('/login.html');return;}
      const d=await api('users/login','POST',{email:f.email,password:f.password});
      if(!d.access_token)throw new Error('Không nhận được access token');
      for(const s of [sessionStorage,localStorage]){s.removeItem(tokenKey);s.removeItem(userKey);}
      const storage=f.remember?localStorage:sessionStorage;
      storage.setItem(tokenKey,d.access_token);storage.setItem(userKey,JSON.stringify(d.user));location.assign('/');
    }catch(err){setError(err.message);}finally{setBusy(false);}
  }
  return <main className="auth"><section className="hero"><span>NT548 · COMMERCE CONSOLE</span><h1>Quản lý cửa hàng nhẹ nhàng hơn.</h1><p>Theo dõi sản phẩm, đơn hàng và hoạt động kinh doanh trong một không gian trực quan.</p></section><form className="panel authform" onSubmit={submit}><h2>{register?'Đăng ký tài khoản':'Đăng nhập tài khoản'}</h2>{register&&<label>Họ tên<input name="name" required/></label>}<label>Email<input name="email" type="email" required/></label><label>Mật khẩu<input name="password" type="password" required/></label>{!register&&<label className="check"><input name="remember" type="checkbox"/> Duy trì đăng nhập</label>}{error&&<p role="alert" className="error">{error}</p>}<button disabled={busy}>{busy?'Đang xử lý...':register?'Đăng ký':'Đăng nhập'}</button><a href={register?'/login.html':'/register.html'}>{register?'Đã có tài khoản? Đăng nhập':'Chưa có tài khoản? Đăng ký'}</a></form></main>;
}
const config={
 products:{title:'Sản phẩm',id:'id',fields:[['id','Mã sản phẩm','number'],['name','Tên sản phẩm','text'],['category','Danh mục','text'],['price','Giá','number']]},
 orders:{title:'Đơn hàng',id:'order_id',fields:[['order_id','Mã đơn','text'],['customer','Khách hàng','text'],['total','Tổng tiền','number'],['status','Trạng thái','select']]},
 users:{title:'Tài khoản hiện tại',id:'id',fields:[['id','ID','text'],['name','Họ tên','text'],['email','Email','text'],['role','Vai trò','text']]}
};
function Resource({kind,items,refresh}) {
 const c=config[kind],[edit,setEdit]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 async function save(e){e.preventDefault();setBusy(true);setError('');const f=Object.fromEntries(new FormData(e.currentTarget));
 for(const [k,,t] of c.fields)if(t==='number')f[k]=Number(f[k]);
 try{await api(kind+(edit.item?'/'+encodeURIComponent(edit.item[c.id]):''),edit.item?'PUT':'POST',f);setEdit(null);await refresh();}catch(err){setError(err.message);}finally{setBusy(false);}}
 async function remove(row){if(!window.confirm('Xóa mục này?'))return;setError('');try{await api(kind+'/'+encodeURIComponent(row[c.id]),'DELETE');await refresh();}catch(err){setError(err.message);}}
 return <section className="panel"><div className="sectionhead"><h2>{c.title}</h2>{kind!=='users'&&<button onClick={()=>{setEdit({item:null});setError('');}}>+ Thêm</button>}</div>{error&&<p className="error" role="alert">{error}</p>}<div className="tablewrap"><table><thead><tr>{c.fields.map(([k,label])=><th key={k}>{label}</th>)}{kind!=='users'&&<th>Thao tác</th>}</tr></thead><tbody>{items.map(row=><tr key={row[c.id]}>{c.fields.map(([k])=><td key={k}>{['price','total'].includes(k)?money(row[k]):String(row[k]??'')}</td>)}{kind!=='users'&&<td><button className="secondary" onClick={()=>{setEdit({item:row});setError('');}}>Sửa</button> <button className="danger" onClick={()=>remove(row)}>Xóa</button></td>}</tr>)}</tbody></table>{!items.length&&<p>Chưa có dữ liệu.</p>}</div>{edit&&<div className="overlay"><form className="panel editor" onSubmit={save}><h2>{edit.item?'Chỉnh sửa':'Thêm mới'} {c.title.toLowerCase()}</h2>{c.fields.map(([k,label,t])=><label key={k}>{label}{t==='select'?<select name={k} defaultValue={edit.item?.[k]||'PENDING'}>{['PENDING','PROCESSING','COMPLETED','CANCELLED'].map(v=><option key={v}>{v}</option>)}</select>:<input name={k} type={t} defaultValue={edit.item?.[k]??''} readOnly={!!edit.item&&k===c.id} min={t==='number'?(k==='id'?1:0):undefined} step={t==='number'?(k==='id'?1:0.01):undefined} required/>}</label>)}{error&&<p className="error">{error}</p>}<div className="sectionhead"><button type="button" className="secondary" onClick={()=>setEdit(null)}>Hủy</button><button disabled={busy}>Lưu</button></div></form></div>}</section>;
}
function Dashboard(){
 const [data,setData]=useState({users:[],products:[],orders:[]}),[error,setError]=useState(''),[busy,setBusy]=useState(true);
 const kinds=page==='products'?['products']:page==='orders'?['orders']:['users','products','orders'];
 async function refresh(){setBusy(true);setError('');try{const results=await Promise.all(kinds.map(k=>k==='users'?api('users/me').then(user=>[user]):api(k)));for(const r of results)if(!Array.isArray(r))throw new Error('Dữ liệu API không hợp lệ');setData(prev=>({...prev,...Object.fromEntries(kinds.map((k,i)=>[k,results[i]]))}));}catch(err){setError(err.message);}finally{setBusy(false);}}
 useEffect(()=>{if(!token())logout();else refresh();},[]);
 if(!token())return null;
 return <><nav><strong>NT548 Commerce</strong><div><a href="/">Tổng quan</a><a href="/products.html">Sản phẩm</a><a href="/orders.html">Đơn hàng</a></div><button className="secondary" onClick={logout}>Đăng xuất</button></nav><main className="dashboard"><h1>{page==='products'?'Quản lý sản phẩm':page==='orders'?'Quản lý đơn hàng':'Tổng quan cửa hàng'}</h1><p className="muted">Microservices · ReactJS · NT548</p>{page==='index'&&<div className="metrics">{[['Tài khoản hiện tại',data.users.length],['Sản phẩm',data.products.length],['Đơn hàng',data.orders.length],['Doanh thu',money(data.orders.reduce((s,o)=>s+Number(o.total||0),0))]].map(([k,v])=><div className="panel" key={k}><span>{k}</span><h2>{v}</h2></div>)}</div>}{busy&&<p>Đang tải...</p>}{error&&<p className="error" role="alert">Lỗi API: {error} <button className="secondary" onClick={refresh}>Thử lại</button></p>}{kinds.map(k=><Resource key={k} kind={k} items={data[k]} refresh={refresh}/>)}</main></>;
}
createRoot(document.getElementById('root')).render(page==='login'?<Auth/>:page==='register'?<Auth register/>:<Dashboard/>);
