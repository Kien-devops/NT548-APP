import { getAccessToken, endSession } from '../auth/session';

export async function api(path, method='GET', body) {
  const headers = {Accept:'application/json'};
  if (body !== undefined) headers['Content-Type']='application/json';
  if (getAccessToken()) headers.Authorization='Bearer '+getAccessToken();
  const r=await fetch('/api/'+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body)});
  const data=await r.json().catch(()=>({}));
  if (!r.ok) {if ([401,403].includes(r.status) && !['users/login','users/register'].includes(path)) endSession(); throw new Error(data.message || data.error || 'HTTP '+r.status);}
  return data;
}
