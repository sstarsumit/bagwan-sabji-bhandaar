/**
 * End-to-end API verification for orders, pricing, admin auth and modules.
 * Run against a running API:  node scripts/verify-api.mjs
 * Uses the owner bootstrap credentials (OWNER_EMAIL / OWNER_PASSWORD or defaults).
 */
import fs from 'node:fs';
import crypto from 'node:crypto';

const BASE = process.env.API_BASE || 'http://127.0.0.1:5000';
let passed = 0;
let failed = 0;

function check(name, cond, extra = '') {
  if (cond) {
    passed += 1;
    console.log('PASS', name);
  } else {
    failed += 1;
    console.log('FAIL', name, extra);
  }
}

async function call(method, path, { token, body } = {}) {
  const res = await fetch(BASE + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body !== undefined ? JSON.stringify(body) : undefined
  });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = null;
  }
  return { status: res.status, json, text, headers: res.headers };
}

let envText = '';
try {
  envText = fs.readFileSync(new URL('../.env', import.meta.url), 'utf8');
} catch {
  envText = '';
}
const envGet = key => (envText.match(new RegExp(`^${key}=(.*)$`, 'm')) || [])[1]?.trim() || '';
const AUTH_SECRET = envGet('AUTH_SECRET') || 'bagwan-sabji-bhandaar-dev-secret';
const OWNER_EMAIL = envGet('OWNER_EMAIL') || 'owner@bagwansabji.in';
const OWNER_PASSWORD = envGet('OWNER_PASSWORD') || 'Bagwan@2026';

/* 1. Health + catalog */
let r = await call('GET', '/api/health');
check('health ok on mongodb', r.status === 200 && r.json.store === 'mongodb', JSON.stringify(r.json));
const products = (await call('GET', '/api/products')).json.data;
const byId = Object.fromEntries(products.map(p => [p.id, p]));
check('tomato weight config', byId.tomato.saleType === 'weight' && byId.tomato.unit === 'kg' && byId.tomato.minQty === 250 && byId.tomato.presets.join() === '250,500,750,1000');
check('apple piece config', byId.apple.saleType === 'piece' && byId.apple.presets.join() === '1,2,3,5' && byId.apple.unit === 'piece');
check('chilli custom config', byId.chilli.minQty === 50 && byId.chilli.stepQty === 50 && byId.chilli.presets.join() === '50,100,250,500');
check('spinach bunch', byId.spinach.saleType === 'piece' && byId.spinach.unit === 'bunch');

/* 2. Admin auth */
r = await call('POST', '/api/admin/auth/login', { body: { email: OWNER_EMAIL, password: 'wrong-password' } });
check('admin wrong password rejected', r.status === 401);
r = await call('POST', '/api/admin/auth/login', { body: { email: OWNER_EMAIL, password: OWNER_PASSWORD } });
check('owner login ok', r.status === 200 && !!r.json.token && r.json.admin.adminRole === 'owner' && r.json.admin.permissions.includes('*'), r.text.slice(0, 200));
const admin = r.json.token;
check('admin api blocked without token', (await call('GET', '/api/admin/dashboard')).status === 401);

const email = `cust${Date.now()}@example.com`;
const custToken = (await call('POST', '/api/auth/register', { body: { name: 'Test Customer', email, phone: '9876543210', password: 'secret123' } })).json.token;
check('customer register', !!custToken);
check('customer token rejected by admin api', (await call('GET', '/api/admin/dashboard', { token: custToken })).status === 401);
r = await call('GET', '/api/admin/dashboard', { token: admin });
check('dashboard ok', r.status === 200 && typeof r.json.data.metrics.todayOrders === 'number' && r.json.data.salesOverview.length === 7, r.text.slice(0, 200));

const tomatoBefore = byId.tomato;
const appleBefore = byId.apple;

/* 3. Price management */
r = await call('POST', '/api/admin/prices/tomato', { token: admin, body: { price: 22.5 } });
check('price change', r.status === 200 && r.json.data.product.price === 22.5 && r.json.data.history.oldPrice === tomatoBefore.price);
check('public price updated immediately', (await call('GET', '/api/products/tomato')).json.data.price === 22.5);

r = await call('GET', '/api/admin/prices', { token: admin });
const histEntry = r.json.data.history.find(h => h.productId === 'tomato' && h.newPrice === 22.5);
check('price history old/new/admin', !!histEntry && histEntry.oldPrice === tomatoBefore.price && !!histEntry.changedByName && histEntry.status === 'applied');
check('today summary includes change', r.json.data.today.some(h => h.productId === 'tomato'));
r = await call('POST', `/api/admin/prices/restore/${histEntry._id}`, { token: admin });
check('price restore', r.status === 200 && r.json.data.product.price === tomatoBefore.price, r.text.slice(0, 200));

r = await call('POST', '/api/admin/prices/bulk', { token: admin, body: { category: 'Fruits', percent: 10 } });
check('bulk percent change', r.status === 200 && r.json.data.changes.length >= 4, r.text.slice(0, 200));
const appleBulk = (await call('GET', '/api/products/apple')).json.data.price;
check('bulk +10% on apple', Math.abs(appleBulk - appleBefore.price * 1.1) < 0.01, `got ${appleBulk}`);
await call('POST', '/api/admin/prices/apple', { token: admin, body: { price: appleBefore.price } });

const future = new Date(Date.now() + 3600 * 1000).toISOString();
r = await call('POST', '/api/admin/prices/potato', { token: admin, body: { price: 99, scheduledFor: future } });
check('schedule future price', r.status === 201 && r.json.data.scheduled === true && r.json.data.history.status === 'scheduled');
const schedId = r.json.data.history._id;
check('scheduled price not live yet', (await call('GET', '/api/products/potato')).json.data.price !== 99);
r = await call('POST', `/api/admin/prices/scheduled/${schedId}/cancel`, { token: admin });
check('cancel scheduled price', r.status === 200 && r.json.data.status === 'cancelled');

/* 4. Products + inventory */
r = await call('POST', '/api/admin/products', {
  token: admin,
  body: { name: 'Test Spinach', category: 'Leafy & Brassica', saleType: 'piece', unit: 'bunch', price: 15, costPrice: 10, presets: [1, 2, 4], minQty: 1, stepQty: 1, stockQty: 10, lowStockThreshold: 3 }
});
check('create product', r.status === 201 && r.json.data.id === 'test-spinach' && r.json.data.availableUnits === 10, r.text.slice(0, 200));
const testId = r.json.data?.id;
r = await call('PATCH', `/api/admin/products/${testId}`, { token: admin, body: { name: 'Test Palak', stockQty: 12 } });
check('edit product', r.status === 200 && r.json.data.name === 'Test Palak' && r.json.data.availableUnits === 12);
r = await call('POST', `/api/admin/products/${testId}/stock`, { token: admin, body: { delta: -5, reason: 'Spoiled' } });
check('adjust stock delta', r.status === 200 && r.json.data.availableUnits === 7);
r = await call('POST', `/api/admin/products/${testId}/stock`, { token: admin, body: { absolute: 2, reason: 'Count' } });
check('adjust stock absolute + low stock flag', r.status === 200 && r.json.data.availableUnits === 2 && r.json.data.lowStock === true);
r = await call('GET', `/api/admin/products/${testId}/history`, { token: admin });
check('stock history logged', r.status === 200 && r.json.data.length >= 3, JSON.stringify(r.json).slice(0, 200));
check('delete product', (await call('DELETE', `/api/admin/products/${testId}`, { token: admin })).status === 200);

/* 5. Orders: server pricing, snapshots, stock, idempotency */
const tomatoStock0 = (await call('GET', '/api/products/tomato')).json.data.stockKg;
const appleStock0 = (await call('GET', '/api/products/apple')).json.data.stockQty;
const key = `test-${Date.now()}`;
const baseOrder = {
  idempotencyKey: key,
  distanceKm: 1.5,
  paymentMethod: 'cod',
  customer: { name: 'Test Customer', phone: '9876543210', house: '12A', street: 'MG Road', locality: 'Indiranagar', landmark: 'Metro', city: 'Pune', pincode: '411001' },
  instructions: 'Ring the bell',
  items: [{ productId: 'tomato', quantity: 500 }, { productId: 'apple', quantity: 3 }]
};
r = await call('POST', '/api/orders', { token: custToken, body: baseOrder });
check('order created', r.status === 201 && !!r.json.data?.reference, r.text.slice(0, 300));
const order1 = r.json.data;
const tomatoLine = order1?.items.find(i => i.productId === 'tomato');
const appleLine = order1?.items.find(i => i.productId === 'apple');
check('weight line priced on server', tomatoLine.quantity === 500 && tomatoLine.unitPrice === tomatoBefore.price && tomatoLine.lineTotal === Number((tomatoBefore.price * 0.5).toFixed(2)), JSON.stringify(tomatoLine));
check('piece line priced on server', appleLine.quantity === 3 && appleLine.unitPrice === appleBefore.price && appleLine.lineTotal === appleBefore.price * 3, JSON.stringify(appleLine));
check('order totals + free delivery', order1.subtotal === Number((tomatoLine.lineTotal + appleLine.lineTotal).toFixed(2)) && order1.deliveryFee === 0 && order1.total === order1.subtotal && order1.status === 'NEW');
check('snapshot keeps full address + instructions', order1.customer.pincode === '411001' && order1.customer.house === '12A' && order1.instructions === 'Ring the bell');
check('whatsapp not configured -> honest skipped', r.json.notification.status === 'skipped', JSON.stringify(r.json.notification));

const tomatoStock1 = (await call('GET', '/api/products/tomato')).json.data.stockKg;
check('tomato stock reduced by 500 g', Math.abs(tomatoStock0 - tomatoStock1 - 0.5) < 0.001, `${tomatoStock0} -> ${tomatoStock1}`);
check('apple stock reduced by 3', appleStock0 - (await call('GET', '/api/products/apple')).json.data.stockQty === 3);

r = await call('POST', '/api/orders', { token: custToken, body: baseOrder });
check('duplicate submit returns same order', r.status === 200 && r.json.duplicate === true && r.json.data.reference === order1.reference);
check('duplicate did not reduce stock again', Math.abs(tomatoStock0 - (await call('GET', '/api/products/tomato')).json.data.stockKg - 0.5) < 0.001);

await call('POST', '/api/admin/prices/tomato', { token: admin, body: { price: 30 } });
r = await call('GET', `/api/admin/orders/${order1.reference}`, { token: admin });
check('confirmed order snapshot unchanged after price change', r.json.data.items.find(i => i.productId === 'tomato').unitPrice === tomatoBefore.price);
await call('POST', '/api/admin/prices/tomato', { token: admin, body: { price: tomatoBefore.price } });

/* 6. Invalid orders */
async function badOrder(label, patch, expect) {
  const res = await call('POST', '/api/orders', { body: { ...baseOrder, ...patch, idempotencyKey: `${key}-${label}` } });
  check(label, expect ? res.status === expect : res.status >= 400 && res.status < 500, res.text.slice(0, 160));
}
await badOrder('negative quantity rejected', { items: [{ productId: 'tomato', quantity: -500 }] }, 409);
await badOrder('zero quantity rejected', { items: [{ productId: 'tomato', quantity: 0 }] }, 409);
await badOrder('below minimum quantity rejected', { items: [{ productId: 'tomato', quantity: 100 }] }, 409);
await badOrder('above stock rejected', { items: [{ productId: 'apple', quantity: 9999 }] }, 409);
await badOrder('fractional grams rejected', { items: [{ productId: 'tomato', quantity: 500.5 }] }, 400);
await badOrder('unknown product rejected', { items: [{ productId: 'moon-cheese', quantity: 1 }] }, 400);
await badOrder('outside delivery radius rejected', { distanceKm: 5 }, 400);
await badOrder('missing pincode rejected', { customer: { ...baseOrder.customer, pincode: '' } }, 400);
await badOrder('bad phone rejected', { customer: { ...baseOrder.customer, phone: '123' } }, 400);
await badOrder('below minimum order value rejected', { items: [{ productId: 'tomato', quantity: 500 }] }, 400);
await badOrder('unavailable payment method rejected', { paymentMethod: 'card' }, 400);
await badOrder('duplicate product line rejected', { items: [{ productId: 'tomato', quantity: 500 }, { productId: 'tomato', quantity: 500 }] }, 400);

/* 7. Lifecycle + stock restore */
const potatoBefore = (await call('GET', '/api/products/potato')).json.data.stockKg;
r = await call('POST', '/api/orders', { body: { ...baseOrder, idempotencyKey: `${key}-life`, items: [{ productId: 'potato', quantity: 10000 }] } });
const order2 = r.json.data;
check('second order created', r.status === 201 && !!order2?.reference, r.text.slice(0, 200));
r = await call('PATCH', `/api/admin/orders/${order1.reference}/status`, { token: admin, body: { status: 'ACCEPTED' } });
check('accept order', r.status === 200 && r.json.data.status === 'ACCEPTED' && r.json.notification?.status === 'skipped', r.text.slice(0, 200));
check('invalid transition blocked', (await call('PATCH', `/api/admin/orders/${order1.reference}/status`, { token: admin, body: { status: 'DELIVERED' } })).status === 400);
for (const status of ['PACKING', 'READY', 'OUT_FOR_DELIVERY', 'DELIVERED']) {
  r = await call('PATCH', `/api/admin/orders/${order1.reference}/status`, { token: admin, body: { status } });
}
check('full lifecycle to DELIVERED', r.status === 200 && r.json.data.status === 'DELIVERED' && !!r.json.data.deliveredAt, r.text.slice(0, 200));
check('cancel needs reason', (await call('PATCH', `/api/admin/orders/${order2.reference}/status`, { token: admin, body: { status: 'CANCELLED' } })).status === 400);
r = await call('PATCH', `/api/admin/orders/${order2.reference}/status`, { token: admin, body: { status: 'CANCELLED', reason: 'Customer changed mind' } });
check('cancel with reason', r.status === 200 && r.json.data.status === 'CANCELLED' && r.json.data.statusReason === 'Customer changed mind');
const potatoAfter = (await call('GET', '/api/products/potato')).json.data.stockKg;
check('stock restored on cancel', Math.abs(potatoAfter - potatoBefore) < 0.001, `${potatoBefore} -> ${potatoAfter}`);

/* 8. Order privacy */
check('order details need auth', (await call('GET', `/api/orders/${order1.reference}`)).status === 401);
check('admin token not accepted on customer route', (await call('GET', `/api/orders/${order1.reference}`, { token: admin })).status === 401);
check('owner can view own order', (await call('GET', `/api/orders/${order1.reference}`, { token: custToken })).status === 200);
const otherToken = (await call('POST', '/api/auth/register', { body: { name: 'Other', email: `other${Date.now()}@example.com`, password: 'secret123' } })).json.token;
check('other customer cannot view order', (await call('GET', `/api/orders/${order1.reference}`, { token: otherToken })).status === 403);

/* 9. Invoices */
let pdf = await fetch(`${BASE}/api/orders/${order1.reference}/invoice.pdf`, { headers: { Authorization: `Bearer ${custToken}` } });
const pdfBuf = Buffer.from(await pdf.arrayBuffer());
check('customer invoice pdf', pdf.status === 200 && pdf.headers.get('content-type') === 'application/pdf' && pdfBuf.subarray(0, 4).toString() === '%PDF', String(pdf.status));
pdf = await fetch(`${BASE}/api/admin/orders/${order1.reference}/invoice.pdf`, { headers: { Authorization: `Bearer ${admin}` } });
check('admin invoice pdf', pdf.status === 200);
const key2 = crypto.createHmac('sha256', AUTH_SECRET).update(`invoice:${order1.reference}`).digest('hex').slice(0, 24);
check('bad invoice key rejected', (await call('GET', `/api/invoice/${order1.reference}?key=bad`)).status === 403);
r = await call('GET', `/api/invoice/${order1.reference}?key=${key2}`);
check('signed invoice html', r.status === 200 && r.text.includes('INVOICE') && r.text.includes(order1.reference));
r = await call('POST', `/api/admin/orders/${order1.reference}/send-invoice`, { token: admin });
check('send invoice logs skipped without whatsapp', r.status === 200 && r.json.data.status === 'skipped', r.text.slice(0, 200));

/* 10. Delivery */
r = await call('GET', '/api/admin/deliveries/board', { token: admin });
check('delivery board lists persons', r.status === 200 && Array.isArray(r.json.data.persons) && r.json.data.persons.length >= 1, r.text.slice(0, 200));
const person = r.json.data.persons[0];
r = await call('POST', '/api/admin/deliveries/persons', { token: admin, body: { name: 'Temp Rider', phone: '9123456780' } });
check('add delivery person', r.status === 201 && !!r.json.data._id);
check('delete delivery person', (await call('DELETE', `/api/admin/deliveries/persons/${r.json.data._id}`, { token: admin })).status === 200);

r = await call('POST', '/api/orders', { body: { ...baseOrder, idempotencyKey: `${key}-del`, items: [{ productId: 'onion', quantity: 8000 }] } });
const order3 = r.json.data;
r = await call('PATCH', `/api/admin/orders/${order3.reference}/assign`, { token: admin, body: { deliveryPersonId: person._id } });
check('assign delivery person', r.status === 200 && r.json.data.deliveryPersonName === person.name, r.text.slice(0, 200));
for (const status of ['ACCEPTED', 'PACKING', 'READY', 'OUT_FOR_DELIVERY']) {
  r = await call('PATCH', `/api/admin/orders/${order3.reference}/status`, { token: admin, body: { status } });
}
check('dispatch order', r.status === 200 && r.json.data.status === 'OUT_FOR_DELIVERY');
r = await call('PATCH', `/api/admin/orders/${order3.reference}/payment`, { token: admin, body: { paymentStatus: 'paid' } });
check('payment status update', r.status === 200 && r.json.data.paymentStatus === 'paid');

/* 11. Reports */
r = await call('GET', '/api/admin/reports', { token: admin });
check('report totals', r.status === 200 && r.json.data.totals.orders >= 1 && r.json.data.totals.revenue > 0 && r.json.data.daily.length >= 7, r.text.slice(0, 300));
check('best + low selling', r.json.data.bestSelling.length > 0 && r.json.data.lowSelling.length > 0);
r = await call('GET', '/api/admin/reports/export?type=orders', { token: admin });
check('csv export', r.status === 200 && r.headers.get('content-type').includes('text/csv') && r.text.includes('Order ID'));

/* 12. Settings + notifications */
r = await call('GET', '/api/admin/settings', { token: admin });
check('settings read', r.status === 200 && !!r.json.data.shopName && r.json.whatsapp.configured === false && r.json.data.whatsappNumber === '917610949115');
r = await call('PUT', '/api/admin/settings', { token: admin, body: { deliveryFee: 39 } });
check('settings update', r.status === 200 && r.json.data.deliveryFee === 39);
await call('PUT', '/api/admin/settings', { token: admin, body: { deliveryFee: 29 } });
r = await call('POST', '/api/admin/settings/notifications/test', { token: admin, body: {} });
check('test notification honest skipped', r.status === 200 && r.json.data.status === 'skipped' && r.json.data.to === '917610949115', r.text.slice(0, 200));
r = await call('GET', '/api/admin/settings/notifications', { token: admin });
check('notification logs listed', r.status === 200 && r.json.data.length >= 2 && r.json.data.some(l => l.event === 'order_new'));
r = await call('POST', `/api/admin/settings/notifications/${r.json.data[0]._id}/retry`, { token: admin });
check('retry notification increments attempts', r.status === 200 && r.json.data.attempts >= 2, r.text.slice(0, 200));

/* 13. Logout revokes session */
check('logout ok', (await call('POST', '/api/admin/auth/logout', { token: admin })).status === 200);
check('token revoked after logout', (await call('GET', '/api/admin/auth/me', { token: admin })).status === 401);

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
