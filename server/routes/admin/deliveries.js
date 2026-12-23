import { Router } from 'express';
import { isDatabaseConnected } from '../../config/db.js';
import { DeliveryPerson } from '../../models/DeliveryPerson.js';
import { listOrders } from '../../repositories/orderRepo.js';
import { requirePermission } from '../../middleware/auth.js';
import { isValidCoord, toCoord } from '../../lib/geo.js';
import { emitAdmin } from '../../realtime.js';

const router = Router();
router.use(requirePermission('deliveries'));

function requireDatabase(res) {
  if (!isDatabaseConnected()) {
    res.status(503).json({ error: 'Delivery management needs MongoDB. Start MongoDB and restart the API.' });
    return false;
  }
  return true;
}

const ACTIVE = ['NEW', 'ACCEPTED', 'PACKING', 'READY', 'OUT_FOR_DELIVERY'];

router.get('/board', async (_req, res, next) => {
  try {
    const [orders, persons] = await Promise.all([
      listOrders({ limit: 300 }),
      isDatabaseConnected() ? DeliveryPerson.find().sort({ createdAt: 1 }).lean() : []
    ]);
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const deliveredToday = orders.filter(
      o => o.status === 'DELIVERED' && o.deliveredAt && new Date(o.deliveredAt) >= start
    );
    res.json({
      data: {
        persons,
        activeOrders: orders.filter(o => ACTIVE.includes(o.status)),
        deliveredToday,
        deliveredRecent: orders.filter(o => o.status === 'DELIVERED').slice(0, 15)
      }
    });
  } catch (error) {
    next(error);
  }
});

router.get('/persons', async (_req, res, next) => {
  try {
    if (!requireDatabase(res)) return;
    const data = await DeliveryPerson.find().sort({ createdAt: 1 }).lean();
    res.json({ data });
  } catch (error) {
    next(error);
  }
});

router.post('/persons', async (req, res, next) => {
  try {
    if (!requireDatabase(res)) return;
    const name = String(req.body?.name ?? '').trim();
    const phone = String(req.body?.phone ?? '').replace(/[^\d+]/g, '');
    if (name.length < 2) return res.status(400).json({ error: 'Enter the delivery person name' });
    if (phone.replace(/\D/g, '').length < 10) return res.status(400).json({ error: 'Enter a valid 10-digit phone number' });
    const created = await DeliveryPerson.create({ name: name.slice(0, 60), phone: phone.slice(0, 16) });
    res.status(201).json({ data: created.toObject() });
  } catch (error) {
    next(error);
  }
});

router.patch('/persons/:id', async (req, res, next) => {
  try {
    if (!requireDatabase(res)) return;
    const patch = {};
    if (req.body?.name !== undefined) {
      const name = String(req.body.name).trim();
      if (name.length < 2) return res.status(400).json({ error: 'Enter the delivery person name' });
      patch.name = name.slice(0, 60);
    }
    if (req.body?.phone !== undefined) {
      const phone = String(req.body.phone).replace(/[^\d+]/g, '');
      if (phone.replace(/\D/g, '').length < 10) return res.status(400).json({ error: 'Enter a valid phone number' });
      patch.phone = phone.slice(0, 16);
    }
    if (req.body?.active !== undefined) patch.active = Boolean(req.body.active);
    const updated = await DeliveryPerson.findByIdAndUpdate(req.params.id, { $set: patch }, { new: true }).lean();
    if (!updated) return res.status(404).json({ error: 'Delivery person not found' });
    res.json({ data: updated });
  } catch (error) {
    next(error);
  }
});

/** Save the live location sent from the delivery person's phone. */
router.post('/persons/:id/location', async (req, res, next) => {
  try {
    if (!requireDatabase(res)) return;
    const latitude = toCoord(req.body?.latitude);
    const longitude = toCoord(req.body?.longitude);
    if (!isValidCoord(latitude, longitude)) {
      return res.status(400).json({ error: 'Location is not valid' });
    }
    const updated = await DeliveryPerson.findByIdAndUpdate(
      req.params.id,
      { $set: { lastLatitude: latitude, lastLongitude: longitude, lastLocationAt: new Date() } },
      { new: true }
    ).lean();
    if (!updated) return res.status(404).json({ error: 'Delivery person not found' });
    emitAdmin('delivery:location', {
      personId: String(updated._id),
      name: updated.name,
      latitude: updated.lastLatitude,
      longitude: updated.lastLongitude,
      lastLocationAt: updated.lastLocationAt
    });
    res.json({ data: updated });
  } catch (error) {
    next(error);
  }
});

/** Stop sharing: remove the saved live location. */
router.delete('/persons/:id/location', async (req, res, next) => {
  try {
    if (!requireDatabase(res)) return;
    const updated = await DeliveryPerson.findByIdAndUpdate(
      req.params.id,
      { $set: { lastLatitude: null, lastLongitude: null, lastLocationAt: null } },
      { new: true }
    ).lean();
    if (!updated) return res.status(404).json({ error: 'Delivery person not found' });
    emitAdmin('delivery:location', { personId: String(updated._id), stopped: true });
    res.json({ data: updated });
  } catch (error) {
    next(error);
  }
});

router.delete('/persons/:id', async (req, res, next) => {
  try {
    if (!requireDatabase(res)) return;
    const orders = await listOrders({ limit: 300 });
    const busy = orders.some(
      o => o.deliveryPersonId === req.params.id && ['ACCEPTED', 'PACKING', 'READY', 'OUT_FOR_DELIVERY'].includes(o.status)
    );
    if (busy) {
      return res.status(409).json({ error: 'This person has active deliveries. Reassign them or mark them inactive.' });
    }
    const removed = await DeliveryPerson.findByIdAndDelete(req.params.id).lean();
    if (!removed) return res.status(404).json({ error: 'Delivery person not found' });
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});

export default router;
