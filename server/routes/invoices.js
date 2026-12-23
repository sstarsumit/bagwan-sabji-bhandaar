import { Router } from 'express';
import { getOrder } from '../repositories/orderRepo.js';
import { getSettings } from '../repositories/settingsRepo.js';
import { invoiceHtml, streamInvoicePdf } from '../services/invoice.js';
import { invoiceKey } from '../services/whatsapp.js';

const router = Router();

/**
 * Signed invoice links (sent on WhatsApp).
 * The HMAC key in the query string limits access to recipients who got the link.
 */
function keyIsValid(reference, key) {
  return typeof key === 'string' && key.length > 0 && key === invoiceKey(reference);
}

router.get('/:reference', async (req, res, next) => {
  try {
    const { reference } = req.params;
    if (!keyIsValid(reference, req.query.key)) {
      return res.status(403).send('<h1>Invoice link is not valid</h1><p>Ask the shop for a fresh link.</p>');
    }
    const order = await getOrder(reference);
    if (!order) return res.status(404).send('<h1>Order not found</h1>');
    const settings = await getSettings();
    res.type('html').send(invoiceHtml(order, { ...settings, invoiceKey: req.query.key }));
  } catch (error) {
    next(error);
  }
});

router.get('/:reference.pdf', async (req, res, next) => {
  try {
    const { reference } = req.params;
    if (!keyIsValid(reference, req.query.key)) {
      return res.status(403).json({ error: 'Invoice link is not valid' });
    }
    const order = await getOrder(reference);
    if (!order) return res.status(404).json({ error: 'Order not found' });
    const settings = await getSettings();
    streamInvoicePdf(order, settings, res);
  } catch (error) {
    next(error);
  }
});

export default router;
