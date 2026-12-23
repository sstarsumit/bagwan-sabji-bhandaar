import { randomUUID } from 'node:crypto';
import { isDatabaseConnected } from '../config/db.js';
import { Order } from '../models/Order.js';

const memory = { orders: [] };

const LEGACY_STATUS = {
  placed: 'NEW',
  packing: 'PACKING',
  out_for_delivery: 'OUT_FOR_DELIVERY',
  delivered: 'DELIVERED',
  cancelled: 'CANCELLED'
};

export function buildReference() {
  const stamp = Date.now().toString(36).toUpperCase().slice(-6);
  const rand = randomUUID().slice(0, 4).toUpperCase();
  return `BSB-${stamp}-${rand}`;
}

/** Normalises legacy orders (lowercase status, quantityKg items) to the current shape. */
export function normalizeOrder(raw) {
  if (!raw) return null;
  const order = { ...raw };
  order.status = LEGACY_STATUS[order.status] ?? order.status ?? 'NEW';
  order.discount = Number(order.discount) || 0;
  order.couponCode = order.couponCode || '';
  order.instructions = order.instructions || '';
  order.paymentMethod = order.paymentMethod || 'cod';
  order.paymentStatus = order.paymentStatus || 'pending';
  order.invoiceNumber = order.invoiceNumber || `INV-${order.reference}`;
  order.statusHistory = Array.isArray(order.statusHistory) && order.statusHistory.length
    ? order.statusHistory
    : [{ status: order.status, at: order.createdAt ?? new Date().toISOString(), by: 'system', byName: '', note: '' }];

  const customer = order.customer ?? {};
  order.customer = {
    name: customer.name || 'Guest',
    phone: customer.phone || '',
    house: customer.house || '',
    street: customer.street || '',
    locality: customer.locality || '',
    landmark: customer.landmark || '',
    city: customer.city || '',
    state: customer.state || '',
    pincode: customer.pincode || '',
    address: customer.address || '',
    latitude: Number.isFinite(Number(customer.latitude)) && customer.latitude !== null && customer.latitude !== '' ? Number(customer.latitude) : null,
    longitude: Number.isFinite(Number(customer.longitude)) && customer.longitude !== null && customer.longitude !== '' ? Number(customer.longitude) : null
  };

  order.items = (order.items ?? []).map(item => {
    const legacyQty = item.quantity === undefined && item.quantityKg !== undefined
      ? Math.round(Number(item.quantityKg) * 1000)
      : Math.round(Number(item.quantity) || 0);
    return {
      productId: item.productId,
      name: item.name,
      image: item.image || `/produce/${item.productId}.jpg`,
      emoji: item.emoji || '🥕',
      saleType: item.saleType || 'weight',
      unit: item.unit || 'kg',
      quantity: legacyQty,
      unitPrice: Number(item.unitPrice) || 0,
      lineTotal: Number(item.lineTotal) || 0
    };
  });

  return order;
}

export async function createOrder(payload) {
  if (payload.idempotencyKey) {
    const existing = await findOrderByIdempotencyKey(payload.idempotencyKey);
    if (existing) return normalizeOrder(existing);
  }

  const reference = buildReference();
  const now = new Date();
  const doc = {
    ...payload,
    reference,
    invoiceNumber: `INV-${reference}`,
    status: 'NEW',
    statusHistory: [{ status: 'NEW', at: now, by: 'customer', byName: payload.customer?.name ?? 'Customer', note: 'Order placed' }]
  };

  if (isDatabaseConnected()) {
    try {
      const created = await Order.create(doc);
      return normalizeOrder(created.toObject());
    } catch (error) {
      // Duplicate submit with the same idempotency key: return the original order.
      if (error?.code === 11000 && payload.idempotencyKey) {
        const existing = await findOrderByIdempotencyKey(payload.idempotencyKey);
        if (existing) return normalizeOrder(existing);
      }
      throw error;
    }
  }

  const order = { ...doc, _id: reference, createdAt: now.toISOString(), updatedAt: now.toISOString() };
  memory.orders.unshift(order);
  return normalizeOrder(order);
}

export async function findOrderByIdempotencyKey(key) {
  if (!key) return null;
  if (isDatabaseConnected()) return Order.findOne({ idempotencyKey: key }).lean();
  return memory.orders.find(o => o.idempotencyKey === key) ?? null;
}

export async function listOrders({ limit = 50, status, phone, from, to, search } = {}) {
  if (isDatabaseConnected()) {
    const query = {};
    if (status) query.status = status;
    if (phone) query['customer.phone'] = { $regex: String(phone).replace(/\D/g, ''), $options: 'i' };
    if (from || to) {
      query.createdAt = {};
      if (from) query.createdAt.$gte = new Date(from);
      if (to) query.createdAt.$lte = new Date(to);
    }
    if (search) {
      const rx = { $regex: String(search).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' };
      query.$or = [{ reference: rx }, { 'customer.name': rx }, { 'customer.phone': rx }];
    }
    const docs = await Order.find(query).sort({ createdAt: -1 }).limit(limit).lean();
    return docs.map(normalizeOrder);
  }

  let items = memory.orders.map(normalizeOrder);
  if (status) items = items.filter(o => o.status === status);
  if (phone) items = items.filter(o => o.customer.phone.includes(phone));
  if (from) items = items.filter(o => new Date(o.createdAt) >= new Date(from));
  if (to) items = items.filter(o => new Date(o.createdAt) <= new Date(to));
  if (search) {
    const q = search.toLowerCase();
    items = items.filter(
      o =>
        o.reference.toLowerCase().includes(q) ||
        o.customer.name.toLowerCase().includes(q) ||
        o.customer.phone.includes(q)
    );
  }
  return items.slice(0, limit);
}

export async function listOrdersInRange(from, to) {
  return listOrders({ limit: 5000, from, to });
}

export async function getOrder(reference) {
  if (isDatabaseConnected()) {
    const doc = await Order.findOne({ reference }).lean();
    return normalizeOrder(doc);
  }
  const order = memory.orders.find(o => o.reference === reference);
  return normalizeOrder(order ?? null);
}

export async function listOrdersByUser(userId) {
  if (!userId) return [];
  if (isDatabaseConnected()) {
    const docs = await Order.find({ userId: String(userId) }).sort({ createdAt: -1 }).limit(100).lean();
    return docs.map(normalizeOrder);
  }
  return memory.orders.filter(o => o.userId === String(userId)).map(normalizeOrder);
}

export async function updateOrder(reference, patch) {
  if (isDatabaseConnected()) {
    const updated = await Order.findOneAndUpdate({ reference }, { $set: patch }, { new: true }).lean();
    return normalizeOrder(updated);
  }
  const order = memory.orders.find(o => o.reference === reference);
  if (!order) return null;
  Object.assign(order, patch, { updatedAt: new Date().toISOString() });
  return normalizeOrder(order);
}

export async function updateOrderStatus(reference, { status, reason = '', admin = {} }) {
  const current = await getOrder(reference);
  if (!current) return null;
  const entry = {
    status,
    at: new Date().toISOString(),
    by: admin.id ?? 'system',
    byName: admin.name ?? 'System',
    note: reason || ''
  };
  const patch = {
    status,
    statusReason: reason || '',
    statusHistory: [...(current.statusHistory ?? []), entry]
  };
  if (status === 'DELIVERED') patch.deliveredAt = new Date();
  return updateOrder(reference, patch);
}

export async function getOrderCountsToday() {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const orders = await listOrders({ limit: 5000, from: start.toISOString() });
  return orders;
}
