import { Router } from 'express';
import { isDatabaseConnected } from '../config/db.js';
import { Coupon } from '../models/Coupon.js';
import { DeliveryPerson } from '../models/DeliveryPerson.js';
import { createOrder, getOrder, updateOrder, listOrdersByUser, findOrderByIdempotencyKey } from '../repositories/orderRepo.js';
import { getVegetable, consumeStock, restoreStock, recordInventory } from '../repositories/productRepo.js';
import { getSettings } from '../repositories/settingsRepo.js';
import { optionalAuth, requireAuth } from '../middleware/auth.js';
import { validateQuantity, lineTotal, normalizeProduct, round2 } from '../lib/quantity.js';
import { notifyOrderEvent } from '../services/whatsapp.js';
import { streamInvoicePdf } from '../services/invoice.js';
import { emitAdmin } from '../realtime.js';
import { haversineKm, isValidCoord, roundKm, toCoord } from '../lib/geo.js';

const router = Router();

const clean = (value, max = 160) => String(value ?? '').trim().slice(0, max);
const onlyDigits = value => String(value ?? '').replace(/\D/g, '');

function fail(status, error) {
  return Object.assign(new Error(error), { status });
}

function normalisePhone(raw) {
  let digits = onlyDigits(raw);
  if (digits.length === 12 && digits.startsWith('91')) digits = digits.slice(2);
  if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1);
  return digits;
}

function validateCustomer(body, settings) {
  const name = clean(body?.name, 80);
  const phone = normalisePhone(body?.phone);
  const house = clean(body?.house, 80);
  const street = clean(body?.street, 120);
  const locality = clean(body?.locality, 120);
  const landmark = clean(body?.landmark, 120);
  const city = clean(body?.city, 60) || clean(settings.city, 60) || 'Local';
  const state = clean(body?.state, 60);
  const pincode = onlyDigits(body?.pincode).slice(0, 6);
  const latitude = toCoord(body?.latitude);
  const longitude = toCoord(body?.longitude);

  if (name.length < 2) throw fail(400, 'Please enter the customer name');
  if (phone.length !== 10) throw fail(400, 'Enter a valid 10-digit mobile number');
  if (house.length < 1) throw fail(400, 'House / flat number is required');
  if (street.length < 2) throw fail(400, 'Street is required');
  if (locality.length < 2) throw fail(400, 'Area / locality is required');
  if (pincode.length !== 6) throw fail(400, 'Enter a valid 6-digit PIN code');
  if (!isValidCoord(latitude, longitude)) {
    throw fail(400, 'Please set your delivery location on the map before placing the order');
  }

  return {
    name,
    phone,
    house,
    street,
    locality,
    landmark,
    city,
    state,
    pincode,
    latitude,
    longitude,
    address: [house, street, locality, landmark ? `Near ${landmark}` : '', city, state, pincode].filter(Boolean).join(', ')
  };
}

async function resolveCoupon(code, subtotal) {
  const raw = clean(code, 30).toUpperCase();
  if (!raw) return { code: '', discount: 0, couponId: null };
  if (!isDatabaseConnected()) throw fail(400, 'Coupon codes are not available right now');
  const coupon = await Coupon.findOne({ code: raw }).lean();
  if (!coupon || !coupon.active) throw fail(400, 'Coupon code is not valid');
  if (coupon.expiresAt && new Date(coupon.expiresAt) < new Date()) throw fail(400, 'Coupon code has expired');
  if (coupon.usageLimit > 0 && coupon.usedCount >= coupon.usageLimit) {
    throw fail(400, 'Coupon usage limit is reached');
  }
  if (subtotal < (coupon.minOrder || 0)) {
    throw fail(400, `Coupon needs a minimum order of ₹${coupon.minOrder}`);
  }
  let discount = coupon.type === 'percent' ? (subtotal * coupon.value) / 100 : coupon.value;
  if (coupon.maxDiscount > 0) discount = Math.min(discount, coupon.maxDiscount);
  discount = round2(Math.min(discount, subtotal));
  return { code: coupon.code, discount, couponId: coupon._id };
}

/**
 * POST /api/orders — creates an order.
 * Prices and totals are calculated here on the server. The client never sends prices.
 * Each order item stores a snapshot: product name, unit, quantity, unit price and subtotal.
 */
router.post('/', optionalAuth, async (req, res, next) => {
  const consumed = [];
  try {
    const body = req.body ?? {};
    const { items, instructions = '', paymentMethod = 'cod', idempotencyKey } = body;
    const settings = await getSettings();

    // Duplicate submit (same idempotency key) returns the original order.
    const idem = clean(idempotencyKey, 80);
    if (idem) {
      const existing = await findOrderByIdempotencyKey(idem);
      if (existing) return res.status(200).json({ data: existing, duplicate: true, notification: null });
    }

    if (!Array.isArray(items) || items.length === 0) throw fail(400, 'Order must contain at least one item');
    if (items.length > 60) throw fail(400, 'Too many items in one order');

    const customer = validateCustomer(body.customer ?? {}, settings);
    if (!Array.isArray(settings.paymentOptions) || !settings.paymentOptions.includes(paymentMethod)) {
      throw fail(400, 'This payment method is not available');
    }

    // Distance is always calculated on the server from the saved shop pin.
    // The browser value is never trusted. Until the owner sets the shop pin,
    // the radius check stays off and only the value rules apply.
    const shopLat = toCoord(settings.shopLat);
    const shopLng = toCoord(settings.shopLng);
    const shopConfigured = isValidCoord(shopLat, shopLng);
    let km = 0;
    if (shopConfigured) {
      km = roundKm(haversineKm({ lat: customer.latitude, lng: customer.longitude }, { lat: shopLat, lng: shopLng }));
      if (km > Number(settings.deliveryRadiusKm)) {
        throw fail(
          400,
          `Sorry, this address is ${km} km from the shop. We deliver within ${settings.deliveryRadiusKm} km only.`
        );
      }
    }

    // Validate and price every line from the live product catalog.
    const priced = [];
    const seen = new Set();
    for (const line of items) {
      const productId = clean(line?.productId, 60);
      if (!productId) throw fail(400, 'An item is missing its product');
      if (seen.has(productId)) throw fail(400, `Duplicate product in order: ${productId}`);
      seen.add(productId);

      const product = await getVegetable(productId);
      if (!product) throw fail(400, `Unknown or unavailable product: ${productId}`);

      const rawQty = Number(line.quantity);
      if (!Number.isFinite(rawQty) || !Number.isInteger(rawQty)) {
        throw fail(400, `Quantity for ${product.name} must be a whole number`);
      }
      const check = validateQuantity(product, rawQty);
      if (!check.ok) throw fail(409, check.error);

      const lineAmount = lineTotal(product, check.value);
      priced.push({
        productId: product.id,
        name: product.name,
        image: product.image || `/produce/${product.id}.jpg`,
        emoji: product.emoji || '🥕',
        saleType: normalizeProduct(product).saleType,
        unit: normalizeProduct(product).unit,
        quantity: check.value,
        unitPrice: product.price,
        lineTotal: lineAmount
      });
    }

    const subtotal = round2(priced.reduce((sum, line) => sum + line.lineTotal, 0));
    if (subtotal < Number(settings.minOrderValue || 0)) {
      throw fail(400, `Minimum order value is ₹${settings.minOrderValue}. Add a few more items.`);
    }

    const coupon = await resolveCoupon(body.couponCode, subtotal);
    const freeByDistance = shopConfigured && km <= Number(settings.freeDeliveryWithinKm);
    const freeByValue = Number(settings.freeDeliveryAbove) > 0 && subtotal >= Number(settings.freeDeliveryAbove);
    const deliveryFee = freeByDistance || freeByValue ? 0 : Number(settings.deliveryFee) || 0;
    const total = round2(subtotal - coupon.discount + deliveryFee);

    // Take stock atomically line by line. If any line fails, give back what we took.
    for (const line of priced) {
      const updated = await consumeStock(line.productId, line.quantity);
      if (!updated) {
        throw fail(409, `${line.name} just ran out of stock. Please reduce the quantity.`);
      }
      consumed.push(line);
    }

    let order;
    try {
      order = await createOrder({
        userId: req.user?.id ?? '',
        idempotencyKey: idem || undefined,
        items: priced,
        subtotal,
        discount: coupon.discount,
        couponCode: coupon.code,
        deliveryFee,
        total,
        customer,
        instructions: clean(instructions, 300),
        paymentMethod,
        paymentStatus: 'pending',
        slot: clean(body.slot, 60) || 'Today, within 1 hour',
        distanceKm: km,
        stockDeducted: true
      });
    } catch (error) {
      // Race condition: another request created the same order. Restore stock and return it.
      if (idem) {
        const existing = await findOrderByIdempotencyKey(idem);
        if (existing) {
          for (const line of consumed) {
            await restoreStock(line.productId, line.quantity, { reason: 'Duplicate order rollback', type: 'cancel' });
          }
          return res.status(200).json({ data: existing, duplicate: true, notification: null });
        }
      }
      throw error;
    }

    for (const line of priced) {
      await recordInventory({
        productId: line.productId,
        productName: line.name,
        saleType: line.saleType,
        unit: line.unit,
        type: 'order',
        delta: -line.quantity,
        before: 0,
        after: 0,
        reason: `Order ${order.reference}`,
        orderRef: order.reference
      });
    }

    if (coupon.couponId) {
      await Coupon.updateOne({ _id: coupon.couponId }, { $inc: { usedCount: 1 } }).catch(() => {});
    }

    // Notify the owner. A failure never blocks the order.
    let notification = { status: 'skipped', error: '' };
    try {
      const logs = await notifyOrderEvent(order, 'order_new', settings);
      if (logs[0]) {
        notification = { status: logs[0].status, error: logs[0].error || '' };
      }
    } catch (error) {
      notification = { status: 'failed', error: error.message };
    }

    emitAdmin('order:new', { order });

    res.status(201).json({ data: order, notification });
  } catch (error) {
    // Give stock back if the order was not saved.
    for (const line of consumed) {
      await restoreStock(line.productId, line.quantity, {
        reason: 'Order failed before saving',
        type: 'cancel'
      }).catch(() => {});
    }
    if (error.status) return res.status(error.status).json({ error: error.message });
    next(error);
  }
});

/** Customer's own order history. */
router.get('/mine', requireAuth, async (req, res, next) => {
  try {
    res.json({ data: await listOrdersByUser(req.user.id) });
  } catch (error) {
    next(error);
  }
});

/** Customer invoice PDF for their own order. */
router.get('/:reference/invoice.pdf', requireAuth, async (req, res, next) => {
  try {
    const order = await getOrder(req.params.reference);
    if (!order) return res.status(404).json({ error: 'Order not found' });
    if (String(order.userId) !== String(req.user.id)) {
      return res.status(403).json({ error: 'You can only download invoices for your own orders' });
    }
    const settings = await getSettings();
    streamInvoicePdf(order, settings, res);
  } catch (error) {
    next(error);
  }
});

/** Customer order details (own order only). */
router.get('/:reference', requireAuth, async (req, res, next) => {
  try {
    const order = await getOrder(req.params.reference);
    if (!order) return res.status(404).json({ error: 'Order not found' });
    if (String(order.userId) !== String(req.user.id)) {
      return res.status(403).json({ error: 'You can only view your own orders' });
    }

    // While the order is on the way, include the delivery person's latest live location.
    let deliveryPersonLocation = null;
    if (order.status === 'OUT_FOR_DELIVERY' && order.deliveryPersonId && isDatabaseConnected()) {
      const person = await DeliveryPerson.findById(order.deliveryPersonId).lean().catch(() => null);
      const lat = toCoord(person?.lastLatitude);
      const lng = toCoord(person?.lastLongitude);
      if (person && person.lastLocationAt && isValidCoord(lat, lng)) {
        deliveryPersonLocation = { latitude: lat, longitude: lng, lastLocationAt: person.lastLocationAt };
      }
    }
    res.json({ data: { ...order, deliveryPersonLocation } });
  } catch (error) {
    next(error);
  }
});

export { updateOrder };
export default router;
