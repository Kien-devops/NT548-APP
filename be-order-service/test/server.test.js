const { after, before, test } = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");

process.env.JWT_SECRET = "test-only-jwt-secret-with-at-least-32-characters";
const { createApp } = require("../dist/main");

let app;
let baseUrl;

function token() {
  const now = Math.floor(Date.now() / 1000);
  const encode = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const header = encode({ alg: "HS256", typ: "JWT" });
  const payload = encode({ sub: "test-user", exp: now + 60 });
  const signature = crypto.createHmac("sha256", process.env.JWT_SECRET).update(`${header}.${payload}`).digest("base64url");
  return `${header}.${payload}.${signature}`;
}

before(async () => {
  app = await createApp();
  await app.listen(0, "127.0.0.1");
  baseUrl = await app.getUrl();
});

after(async () => {
  await app.close();
});

test("health endpoint is public", async () => {
  const response = await fetch(`${baseUrl}/health`);
  assert.equal(response.status, 200);
});

test("orders require auth and return data with a valid token", async () => {
  assert.equal((await fetch(`${baseUrl}/api/orders`)).status, 401);
  const response = await fetch(`${baseUrl}/api/orders`, {
    headers: { authorization: `Bearer ${token()}` },
  });
  assert.equal(response.status, 200);
  assert.ok((await response.json()).length > 0);
});

test("legacy health path, CRUD and validation remain compatible", async () => {
  const headers={authorization:'Bearer '+token(),'content-type':'application/json'};
  assert.equal((await fetch(baseUrl+'/api/orders/health')).status,200);
  const url=baseUrl+'/api/orders';
  const call=(method,path='',body)=>fetch(url+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body)});
  assert.equal((await call('POST','',{order_id:'TEST-BAD',customer:'A',total:-1})).status,400);
  const created=await call('POST','',{order_id:'TEST-1',customer:'A',total:12});
  assert.equal(created.status,201);
  assert.equal((await created.json()).status,'PENDING');
  assert.equal((await call('GET','/TEST-1')).status,200);
  const updated=await call('PUT','/TEST-1',{status:'COMPLETED'});
  assert.equal(updated.status,200);
  assert.equal((await updated.json()).status,'COMPLETED');
  assert.equal((await call('DELETE','/TEST-1')).status,200);
  assert.equal((await call('GET','/TEST-1')).status,404);
  assert.equal((await fetch(url,{headers:{authorization:'Bearer invalid'}})).status,401);
});
