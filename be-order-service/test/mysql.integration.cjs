// Run only in the disposable local Compose Order container:
 // docker exec -i nt548-study-be-order-service-1 node - < test/mysql.integration.cjs
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { PrismaService } = require('./dist/prisma/prisma.service');
const { OrdersService } = require('./dist/orders/orders.service');

async function run() {
  assert.equal(process.env.DB_HOST, 'mysql', 'Local Compose only');
  assert.ok(!process.env.DATABASE_URL, 'Do not run against an external database');
  const prisma = new PrismaService();
  await prisma.onModuleInit();
  const orders = new OrdersService(prisma);
  const id = 'TEST-' + randomUUID();
  let created = false;
  try {
    assert.ok(Array.isArray(await orders.list()));
    await orders.create({order_id:id,customer:'Prisma integration test',total:12.5}, '');
    created = true;
    const row = await orders.find(id);
    assert.equal(row.total,'12.50');
    assert.equal(row.status,'PENDING');
    assert.equal((await orders.update(id,{status:'COMPLETED'})).status,'COMPLETED');
    await orders.remove(id);
    created = false;
    await assert.rejects(() => orders.find(id), error => error.getStatus() === 404);
    console.log('PASS Prisma MySQL list/create/read/update/delete');
  } finally {
    if (created) await orders.remove(id);
    await prisma.onModuleDestroy();
  }
}
run().catch(error=>{ console.error(error.message); process.exitCode=1; });
