import { Router } from 'express';
import { getSettings, updateSettings } from '../../repositories/settingsRepo.js';
import { requirePermission } from '../../middleware/auth.js';
import {
  whatsappStatus,
  normalizePhone,
  sendAndLog,
  listNotificationLogs,
  retryNotification
} from '../../services/whatsapp.js';

const router = Router();

/** Read settings: any signed-in admin (needed for order screens and banners). */
router.get('/', async (_req, res, next) => {
  try {
    const [data, settings] = await Promise.all([getSettings(), getSettings()]);
    res.json({ data, whatsapp: whatsappStatus(), settings });
  } catch (error) {
    next(error);
  }
});

/** Update settings: owner only. */
router.put('/', requirePermission('settings'), async (req, res, next) => {
  try {
    const data = await updateSettings(req.body ?? {});
    res.json({ data, whatsapp: whatsappStatus() });
  } catch (error) {
    next(error);
  }
});

router.get('/notifications', requirePermission('settings'), async (req, res, next) => {
  try {
    const limit = Math.min(Number(req.query.limit) || 100, 300);
    const data = await listNotificationLogs({ limit, status: req.query.status || undefined });
    res.json({ data });
  } catch (error) {
    next(error);
  }
});

router.post('/notifications/test', requirePermission('settings'), async (req, res, next) => {
  try {
    const settings = await getSettings();
    const to = normalizePhone(req.body?.to || process.env.SHOP_OWNER_WHATSAPP || settings.whatsappNumber);
    const log = await sendAndLog({
      to,
      recipientType: 'owner',
      event: 'test',
      body: `Bagwan Sabji Bhandaar test notification. WhatsApp alerts are connected. Time: ${new Date().toLocaleString('en-IN')}`
    });
    res.json({ data: log });
  } catch (error) {
    next(error);
  }
});

router.post('/notifications/:id/retry', requirePermission('settings'), async (req, res, next) => {
  try {
    const log = await retryNotification(req.params.id);
    if (!log) return res.status(404).json({ error: 'Notification log not found' });
    res.json({ data: log });
  } catch (error) {
    next(error);
  }
});

export default router;
