import { createHmac } from 'node:crypto';
import { isDatabaseConnected } from '../config/db.js';
import { NotificationLog } from '../models/NotificationLog.js';
import { formatQty } from '../lib/quantity.js';

const memoryLogs = [];

export function normalizePhone(raw) {
  let digits = String(raw ?? '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 10) digits = `91${digits}`;
  if (digits.length === 11 && digits.startsWith('0')) digits = `91${digits.slice(1)}`;
  if (digits.length === 12 && digits.startsWith('91')) return digits;
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

export function whatsappConfig() {
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID || '';
  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN || '';
  return {
    configured: Boolean(phoneNumberId && accessToken),
    phoneNumberIdMasked: phoneNumberId ? `…${phoneNumberId.slice(-4)}` : '',
    accessTokenSet: Boolean(accessToken),
    apiVersion: process.env.WHATSAPP_API_VERSION || 'v21.0',
    templates: {
      ownerOrder: process.env.WHATSAPP_TEMPLATE_OWNER_ORDER || '',
      customerUpdate: process.env.WHATSAPP_TEMPLATE_CUSTOMER_UPDATE || ''
    }
  };
}

export function appBaseUrl(settings) {
  const raw =
    settings?.publicUrl ||
    process.env.APP_URL ||
    (process.env.CLIENT_ORIGIN || '').split(',')[0] ||
    'http://localhost:5173';
  return String(raw).replace(/\/+$/, '');
}

export function invoiceKey(reference) {
  const secret = process.env.AUTH_SECRET || 'bagwan-sabji-bhandaar-dev-secret';
  return createHmac('sha256', secret).update(`invoice:${reference}`).digest('hex').slice(0, 24);
}

export function invoiceUrl(order, settings) {
  return `${appBaseUrl(settings)}/api/invoice/${encodeURIComponent(order.reference)}?key=${invoiceKey(order.reference)}`;
}

export function adminOrderUrl(order, settings) {
  return `${appBaseUrl(settings)}/#/admin/orders?ref=${encodeURIComponent(order.reference)}`;
}

const money = value => `₹${Number(value || 0).toFixed(2).replace(/\.00$/, '')}`;

function paymentLabel(method) {
  return method === 'upi' ? 'UPI' : 'Cash on Delivery';
}
function paymentStatusLabel(status) {
  return String(status || 'pending').replace(/^./, c => c.toUpperCase());
}

export function buildOwnerOrderMessage(order, settings) {
  const c = order.customer ?? {};
  const itemLines = (order.items ?? [])
    .map(item => {
      const unitLabel = item.unit === 'bunch' ? 'bunch' : item.saleType === 'piece' ? 'piece' : 'kg';
      return [
        item.name,
        `Quantity: ${formatQty(item, item.quantity)}`,
        `Unit Price: ${money(item.unitPrice)}/${unitLabel}`,
        `Subtotal: ${money(item.lineTotal)}`
      ].join('\n');
    })
    .join('\n\n');

  const hasLocation = Number.isFinite(Number(c.latitude)) && c.latitude !== null && c.latitude !== '' &&
    Number.isFinite(Number(c.longitude)) && c.longitude !== null && c.longitude !== '';
  const locationLines = hasLocation
    ? [
        '',
        'LOCATION:',
        `Latitude: ${c.latitude}`,
        `Longitude: ${c.longitude}`,
        `Google Maps: https://www.google.com/maps?q=${c.latitude},${c.longitude}`,
        order.distanceKm !== undefined ? `Distance from shop: ${order.distanceKm} km` : ''
      ].filter(line => line !== '')
    : [];

  return [
    'NEW BAGWAN SABJI BHANDAAR ORDER',
    '',
    `Order ID: #${order.reference}`,
    '',
    'CUSTOMER DETAILS:',
    `Name: ${c.name || ''}`,
    `Phone: ${c.phone || ''}`,
    '',
    'DELIVERY ADDRESS:',
    `House/Flat: ${c.house || ''}`,
    `Street: ${c.street || ''}`,
    `Area: ${c.locality || ''}`,
    `Landmark: ${c.landmark || '-'}`,
    `City: ${c.city || ''}`,
    `State: ${c.state || '-'}`,
    `PIN Code: ${c.pincode || ''}`,
    ...locationLines,
    '',
    'ORDER ITEMS:',
    itemLines,
    '',
    'BILL SUMMARY:',
    `Subtotal: ${money(order.subtotal)}`,
    `Discount: ${money(order.discount)}`,
    `Delivery: ${money(order.deliveryFee)}`,
    `TOTAL: ${money(order.total)}`,
    '',
    `Payment Method: ${paymentLabel(order.paymentMethod)}`,
    `Payment Status: ${paymentStatusLabel(order.paymentStatus)}`,
    '',
    `Customer Instructions: ${order.instructions || 'None'}`,
    '',
    `Order Time: ${new Date(order.createdAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}`,
    '',
    `View complete order: ${adminOrderUrl(order, settings)}`,
    `Shop: ${settings?.shopName || 'Bagwan Sabji Bhandaar'} · ${settings?.phone || ''}`
  ].join('\n');
}

const CUSTOMER_COPY = {
  order_accepted: (o, s) =>
    `Namaste ${o.customer.name}! Your Bagwan Sabji Bhandaar order #${o.reference} has been ACCEPTED. We are picking your vegetables now. Total: ${money(o.total)}. Questions? Call ${s.phone || ''}.`,
  order_dispatched: (o, s) =>
    `Good news ${o.customer.name}! Your order #${o.reference} is OUT FOR DELIVERY.${o.deliveryPersonName ? ` Delivery partner: ${o.deliveryPersonName} (${o.deliveryPersonPhone}).` : ''} Please keep ${money(o.total)} ready (${paymentLabel(o.paymentMethod)}). Shop: ${s.phone || ''}.`,
  order_delivered: (o, s) =>
    `Your Bagwan Sabji Bhandaar order #${o.reference} was delivered. Thank you for shopping fresh with us! Bill: ${invoiceUrl(o, s)} — ${s.shopName || 'Bagwan Sabji Bhandaar'}`,
  order_cancelled: (o, s) =>
    `Your Bagwan Sabji Bhandaar order #${o.reference} was CANCELLED.${o.statusReason ? ` Reason: ${o.statusReason}.` : ''} Any payment made will be refunded. Call ${s.phone || ''} for help.`,
  order_rejected: (o, s) =>
    `Sorry, your Bagwan Sabji Bhandaar order #${o.reference} could not be accepted.${o.statusReason ? ` Reason: ${o.statusReason}.` : ''} Call ${s.phone || ''} and we will help you reorder.`
};

export function buildCustomerMessage(order, event, settings) {
  const builder = CUSTOMER_COPY[event];
  return builder ? builder(order, settings) : '';
}

function chooseTemplate(recipientType) {
  const config = whatsappConfig();
  return recipientType === 'owner' ? config.templates.ownerOrder : config.templates.customerUpdate;
}

/** Calls the official WhatsApp Business Cloud API. Never throws and never fakes success. */
export async function sendWhatsAppRaw({ to, body, templateName }) {
  const config = whatsappConfig();
  const recipient = normalizePhone(to);

  if (!recipient) {
    return { ok: false, skipped: true, error: 'No recipient number is available' };
  }
  if (!config.configured) {
    return {
      ok: false,
      skipped: true,
      error: 'WhatsApp Business API is not configured (WHATSAPP_PHONE_NUMBER_ID / WHATSAPP_ACCESS_TOKEN missing)'
    };
  }

  const payload = templateName
    ? {
        messaging_product: 'whatsapp',
        to: recipient,
        type: 'template',
        template: {
          name: templateName,
          language: { code: process.env.WHATSAPP_TEMPLATE_LANG || 'en' },
          components: [{ type: 'body', parameters: [{ type: 'text', text: String(body).slice(0, 1024) }] }]
        }
      }
    : {
        messaging_product: 'whatsapp',
        to: recipient,
        type: 'text',
        text: { preview_url: false, body: String(body).slice(0, 4096) }
      };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const res = await fetch(
      `https://graph.facebook.com/${config.apiVersion}/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${process.env.WHATSAPP_ACCESS_TOKEN}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload),
        signal: controller.signal
      }
    );
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      const message = json?.error?.message || `WhatsApp API error (${res.status})`;
      return { ok: false, skipped: false, error: message };
    }
    return { ok: true, skipped: false, providerId: json?.messages?.[0]?.id || '' };
  } catch (error) {
    const message = error?.name === 'AbortError' ? 'WhatsApp API request timed out' : error?.message || 'WhatsApp API request failed';
    return { ok: false, skipped: false, error: message };
  } finally {
    clearTimeout(timer);
  }
}

export async function saveNotificationLog(entry) {
  const doc = {
    ...entry,
    attempts: entry.attempts ?? 1,
    lastAttemptAt: new Date()
  };
  if (isDatabaseConnected()) {
    try {
      const created = await NotificationLog.create(doc);
      return created.toObject();
    } catch (error) {
      console.error('[whatsapp] log failed', error.message);
    }
  }
  const local = { ...doc, _id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, createdAt: new Date().toISOString() };
  memoryLogs.unshift(local);
  memoryLogs.splice(200);
  return local;
}

export async function sendAndLog({ to, recipientType, event, orderRef = '', body, templateName }) {
  const recipient = normalizePhone(to);
  const result = await sendWhatsAppRaw({ to: recipient, body, templateName });
  const log = await saveNotificationLog({
    to: recipient,
    recipientType,
    event,
    orderRef,
    message: body,
    templateName: templateName || '',
    status: result.ok ? 'sent' : result.skipped ? 'skipped' : 'failed',
    providerId: result.providerId || '',
    error: result.error || ''
  });
  return log;
}

/** Sends the right WhatsApp message for an order event and records a log. */
export async function notifyOrderEvent(order, event, settings) {
  const logs = [];
  const prefs = settings?.notificationPrefs ?? {};

  if (event === 'order_new') {
    if (prefs.ownerWhatsapp === false) return logs;
    const number =
      process.env.SHOP_OWNER_WHATSAPP || settings?.whatsappNumber || settings?.phone || '';
    const body = buildOwnerOrderMessage(order, settings);
    logs.push(
      await sendAndLog({
        to: number,
        recipientType: 'owner',
        event,
        orderRef: order.reference,
        body,
        templateName: chooseTemplate('owner')
      })
    );
    return logs;
  }

  if (prefs.customerWhatsapp === false) return logs;
  const body = buildCustomerMessage(order, event, settings);
  if (!body) return logs;
  logs.push(
    await sendAndLog({
      to: order.customer?.phone || '',
      recipientType: 'customer',
      event,
      orderRef: order.reference,
      body,
      templateName: chooseTemplate('customer')
    })
  );
  return logs;
}

export async function sendInvoiceOnWhatsApp(order, settings) {
  const body = `Hello ${order.customer.name}! Here is the invoice for your Bagwan Sabji Bhandaar order #${order.reference}. Amount: ${money(order.total)}. View, print or download it here: ${invoiceUrl(order, settings)}`;
  return sendAndLog({
    to: order.customer?.phone || '',
    recipientType: 'customer',
    event: 'invoice',
    orderRef: order.reference,
    body
  });
}

export async function listNotificationLogs({ limit = 100, status } = {}) {
  if (isDatabaseConnected()) {
    const query = status ? { status } : {};
    return NotificationLog.find(query).sort({ createdAt: -1 }).limit(limit).lean();
  }
  const list = status ? memoryLogs.filter(l => l.status === status) : memoryLogs;
  return list.slice(0, limit);
}

export async function retryNotification(id) {
  let log = null;
  if (isDatabaseConnected()) {
    log = await NotificationLog.findById(id).lean();
    if (!log) return null;
    const result = await sendWhatsAppRaw({ to: log.to, body: log.message, templateName: log.templateName });
    const updated = await NotificationLog.findByIdAndUpdate(
      id,
      {
        $set: {
          status: result.ok ? 'sent' : result.skipped ? 'skipped' : 'failed',
          providerId: result.providerId || '',
          error: result.error || '',
          lastAttemptAt: new Date()
        },
        $inc: { attempts: 1 }
      },
      { new: true }
    ).lean();
    return updated;
  }
  const index = memoryLogs.findIndex(l => l._id === id);
  if (index === -1) return null;
  log = memoryLogs[index];
  const result = await sendWhatsAppRaw({ to: log.to, body: log.message, templateName: log.templateName });
  memoryLogs[index] = {
    ...log,
    status: result.ok ? 'sent' : result.skipped ? 'skipped' : 'failed',
    providerId: result.providerId || '',
    error: result.error || '',
    attempts: (log.attempts || 1) + 1,
    lastAttemptAt: new Date().toISOString()
  };
  return memoryLogs[index];
}

export function whatsappStatus() {
  const config = whatsappConfig();
  return {
    configured: config.configured,
    phoneNumberIdMasked: config.phoneNumberIdMasked,
    accessTokenSet: config.accessTokenSet,
    apiVersion: config.apiVersion,
    templates: config.templates
  };
}
