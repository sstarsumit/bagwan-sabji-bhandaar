import { Router } from 'express';
import {
  listOrders,
  getOrder,
  updateOrderStatus,
  updateOrder,
  normalizeOrder
} from '../../repositories/orderRepo.js';
import { restoreStock, recordInventory, getVegetable } from '../../repositories/productRepo.js';
import { getSettings } from '../../repositories/settingsRepo.js';
import { DeliveryPerson } from '../../models/DeliveryPerson.js';
import { hasPermission, permissionsFor } from '../../config/roles.js';
import { notifyOrderEvent, sendInvoiceOnWhatsApp } from '../../services/whatsapp.js';
import { streamInvoicePdf } from '../../services/invoice.js';
import { emitAdmin } from '../../realtime.js';

const router = Router();

/** Allows a route when the admin has any one of the listed permissions. */
const anyPermission = permissions => (req, res, next) => {
  if (!req.admin) return res.status(401).json({ error: 'Admin sign-in required' });
  if (permissionsFor(req.admin.adminRole).includes('*')) return next();
  if (permissions.some(p => hasPermission(req.admin.adminRole, p))) return next();
  return res.status(403).json({ error: 'Your role does not have access to this action' });
};

export const TRANSITIONS = {
  NEW: ['ACCEPTED', 'REJECTED', 'CANCELLED'],
  ACCEPTED: ['PACKING', 'CANCELLED', 'REJECTED'],
  PACKING: ['READY', 'CANCELLED'],
  READY: ['OUT_FOR_DELIVERY', 'CANCELLED'],
  OUT_FOR_DELIVERY: ['DELIVERED', 'CANCELLED'],
  DELIVERED: [],
  CANCELLED: [],
  REJECTED: []
};

const STATUS_EVENT = {
  ACCEPTED: 'order_accepted',
  OUT_FOR_DELIVERY: 'order_dispatched',
  DELIVERED: 'order_delivered',
  CANCELLED: 'order_cancelled',
  REJECTED: 'order_rejected'
};

router.get('/', anyPermission(['orders', 'orders:view', 'deliveries']), async (req, res, next) => {
  try {
    const { status, phone, search, from, to } = req.query;
    const limit = Math.min(Number(req.query.limit) || 100, 500);
    const data = await listOrders({
      limit,
      status: status || undefined,
      phone: phone || undefined,
      search: search || undefined,
      from: from || undefined,
      to: to || undefined
    });
    res.json({ data, transitions: TRANSITIONS });
  } catch (error) {
    next(error);
  }
});

router.get('/:reference', anyPermission(['orders', 'orders:view', 'deliveries']), async (req, res, next) => {
  try {
    const order = await getOrder(req.params.reference);
    if (!order) return res.status(404).json({ error: 'Order not found' });
    res.json({ data: order });
  } catch (error) {
    next(error);
  }
});

/** Move an order along NEW -> ACCEPTED -> PACKING -> READY -> OUT_FOR_DELIVERY -> DELIVERED. */
router.patch('/:reference/status', anyPermission(['orders', 'deliveries']), async (req, res, next) => {
  try {
    const { status, reason = '' } = req.body ?? {};
    const order = await getOrder(req.params.reference);
    if (!order) return res.status(404).json({ error: 'Order not found' });

    if (req.admin.adminRole === 'delivery_manager' && !['OUT_FOR_DELIVERY', 'DELIVERED'].includes(status)) {
      return res.status(403).json({ error: 'Delivery Manager can only dispatch or mark orders delivered' });
    }

    const allowed = TRANSITIONS[order.status] ?? [];
    if (!allowed.includes(status)) {
      return res.status(400).json({
        error: `Cannot move an order from ${order.status} to ${status}`
      });
    }
    const cleanReason = String(reason || '').trim().slice(0, 200);
    if (['CANCELLED', 'REJECTED'].includes(status) && cleanReason.length < 3) {
      return res.status(400).json({ error: 'Add a reason for cancelling or rejecting the order' });
    }

    const updated = await updateOrderStatus(order.reference, {
      status,
      reason: cleanReason,
      admin: { id: req.admin.id, name: req.admin.name }
    });

    // Put stock back when an order is cancelled or rejected.
    if (['CANCELLED', 'REJECTED'].includes(status) && order.stockDeducted !== false) {
      for (const item of order.items) {
        await restoreStock(item.productId, item.quantity, {
          reason: `Order ${status.toLowerCase()} ${order.reference}${cleanReason ? `: ${cleanReason}` : ''}`,
          type: status === 'REJECTED' ? 'reject' : 'cancel',
          admin: { id: req.admin.id, name: req.admin.name }
        });
      }
      await updateOrder(order.reference, { stockDeducted: false });
    }

    const settings = await getSettings();
    const event = STATUS_EVENT[status];
    let notification = null;
    if (event) {
      const logs = await notifyOrderEvent(updated, event, settings);
      notification = logs[0] ?? null;
    }

    emitAdmin('order:updated', { order: updated });

    const fresh = await getOrder(order.reference);
    res.json({ data: fresh, notification });
  } catch (error) {
    next(error);
  }
});

/** Assign a delivery person. */
router.patch('/:reference/assign', anyPermission(['orders', 'deliveries']), async (req, res, next) => {
  try {
    const { deliveryPersonId } = req.body ?? {};
    const order = await getOrder(req.params.reference);
    if (!order) return res.status(404).json({ error: 'Order not found' });
    if (['DELIVERED', 'CANCELLED', 'REJECTED'].includes(order.status)) {
      return res.status(400).json({ error: 'This order is closed and cannot be assigned' });
    }

    let person = null;
    if (deliveryPersonId) {
      person = await DeliveryPerson.findById(deliveryPersonId).lean().catch(() => null);
      if (!person || person.active === false) {
        return res.status(400).json({ error: 'Choose an active delivery person' });
      }
    }

    const updated = await updateOrder(order.reference, {
      deliveryPersonId: person ? String(person._id) : '',
      deliveryPersonName: person?.name ?? '',
      deliveryPersonPhone: person?.phone ?? '',
      assignedAt: person ? new Date() : null
    });
    emitAdmin('order:updated', { order: updated });
    res.json({ data: updated });
  } catch (error) {
    next(error);
  }
});

/** Payment status update (UPI paid, etc.). */
router.patch('/:reference/payment', anyPermission(['orders']), async (req, res, next) => {
  try {
    const { paymentStatus } = req.body ?? {};
    if (!['pending', 'paid', 'failed', 'refunded'].includes(paymentStatus)) {
      return res.status(400).json({ error: 'Invalid payment status' });
    }
    const updated = await updateOrder(req.params.reference, { paymentStatus });
    if (!updated) return res.status(404).json({ error: 'Order not found' });
    emitAdmin('order:updated', { order: updated });
    res.json({ data: updated });
  } catch (error) {
    next(error);
  }
});

/** Download invoice PDF. */
router.get('/:reference/invoice.pdf', anyPermission(['orders', 'invoices', 'orders:view']), async (req, res, next) => {
  try {
    const order = await getOrder(req.params.reference);
    if (!order) return res.status(404).json({ error: 'Order not found' });
    const settings = await getSettings();
    streamInvoicePdf(order, settings, res);
  } catch (error) {
    next(error);
  }
});

/** Send the invoice link to the customer on WhatsApp. */
router.post('/:reference/send-invoice', anyPermission(['orders', 'invoices']), async (req, res, next) => {
  try {
    const order = await getOrder(req.params.reference);
    if (!order) return res.status(404).json({ error: 'Order not found' });
    if (!order.customer?.phone) {
      return res.status(400).json({ error: 'This order has no customer phone number' });
    }
    const settings = await getSettings();
    const log = await sendInvoiceOnWhatsApp(order, settings);
    res.json({ data: log });
  } catch (error) {
    next(error);
  }
});

/** Manually add an inventory note when stock is corrected from an order screen. */
router.post('/:reference/restock', anyPermission(['orders']), async (req, res, next) => {
  try {
    const order = await getOrder(req.params.reference);
    if (!order) return res.status(404).json({ error: 'Order not found' });
    if (order.stockDeducted === false) {
      return res.status(400).json({ error: 'Stock for this order was already returned' });
    }
    if (!['CANCELLED', 'REJECTED'].includes(order.status)) {
      return res.status(400).json({ error: 'Only cancelled or rejected orders can be restocked' });
    }
    for (const item of order.items) {
      const product = await getVegetable(item.productId, { includeDisabled: true });
      if (!product) continue;
      await restoreStock(item.productId, item.quantity, {
        reason: `Manual restock for ${order.reference}`,
        type: 'cancel',
        admin: { id: req.admin.id, name: req.admin.name }
      });
    }
    await updateOrder(order.reference, { stockDeducted: true });
    res.json({ data: normalizeOrder(await getOrder(order.reference)) });
  } catch (error) {
    next(error);
  }
});

export default router;
export { recordInventory };
