import PDFDocument from 'pdfkit';
import { formatQty } from '../lib/quantity.js';

const esc = value =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const money = value => `₹${Number(value || 0).toFixed(2)}`;
const moneyPdf = value => `Rs. ${Number(value || 0).toFixed(2)}`;

function unitText(item) {
  return item.unit === 'bunch' ? 'bunch' : item.saleType === 'piece' ? 'piece' : 'kg';
}

function paymentLabel(method) {
  return method === 'upi' ? 'UPI' : 'Cash on Delivery';
}

function fullAddress(c) {
  return [c.house, c.street, c.locality, c.landmark ? `Near ${c.landmark}` : '', c.city, c.pincode ? `PIN ${c.pincode}` : '']
    .filter(Boolean)
    .join(', ');
}

function formatDateTime(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
}

export function invoiceHtml(order, settings) {
  const c = order.customer ?? {};
  const rows = (order.items ?? [])
    .map(
      (item, index) => `
      <tr>
        <td>${index + 1}</td>
        <td><strong>${esc(item.name)}</strong></td>
        <td>${esc(formatQty(item, item.quantity))} <span class="muted">(${item.quantity} ${esc(unitText(item)) === 'kg' ? 'g' : esc(unitText(item))}${item.saleType === 'weight' ? ' / 1000 g' : ''})</span></td>
        <td>${money(item.unitPrice)} / ${esc(unitText(item))}</td>
        <td class="right">${money(item.lineTotal)}</td>
      </tr>`
    )
    .join('');

  const base = process.env.APP_URL || 'http://localhost:5000';

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Invoice ${esc(order.invoiceNumber || order.reference)} — ${esc(settings.shopName)}</title>
<style>
  * { box-sizing: border-box; }
  body { font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif; margin: 0; background: #f3f4ef; color: #10261a; padding: 24px; }
  .sheet { max-width: 820px; margin: 0 auto; background: #fff; border-radius: 18px; overflow: hidden; box-shadow: 0 20px 60px -30px rgba(4,18,10,.35); }
  .top { display: flex; justify-content: space-between; gap: 16px; padding: 28px 32px; background: #04120a; color: #fff; flex-wrap: wrap; }
  .brand { display: flex; align-items: center; gap: 14px; }
  .brand img { width: 62px; height: 62px; object-fit: contain; background: #fff; border-radius: 14px; padding: 5px; }
  .brand h1 { margin: 0; font-size: 20px; letter-spacing: -.02em; }
  .brand p { margin: 4px 0 0; font-size: 12px; color: rgba(255,255,255,.6); }
  .inv { text-align: right; font-size: 12px; color: rgba(255,255,255,.75); }
  .inv strong { display: block; font-size: 20px; color: #c8f751; letter-spacing: .04em; }
  .body { padding: 26px 32px 32px; }
  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 22px; }
  .card { border: 1px solid rgba(4,18,10,.1); border-radius: 12px; padding: 14px 16px; font-size: 13px; line-height: 1.55; }
  .card h3 { margin: 0 0 6px; font-size: 10px; text-transform: uppercase; letter-spacing: .16em; color: #4c9a63; }
  table { width: 100%; border-collapse: collapse; font-size: 13px; }
  th { text-align: left; font-size: 10px; text-transform: uppercase; letter-spacing: .1em; color: #667085; border-bottom: 2px solid #04120a; padding: 8px 6px; }
  td { padding: 9px 6px; border-bottom: 1px solid rgba(4,18,10,.07); vertical-align: top; }
  .right { text-align: right; white-space: nowrap; }
  .muted { color: #98a2b3; font-size: 11px; }
  .totals { margin-left: auto; width: 280px; margin-top: 16px; font-size: 13px; }
  .totals div { display: flex; justify-content: space-between; padding: 4px 0; color: #475467; }
  .totals .grand { border-top: 2px solid #04120a; margin-top: 6px; padding-top: 8px; font-size: 16px; font-weight: 800; color: #04120a; }
  .foot { margin-top: 24px; font-size: 12px; color: #667085; border-top: 1px dashed rgba(4,18,10,.15); padding-top: 14px; display: flex; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
  .actions { max-width: 820px; margin: 0 auto 16px; display: flex; gap: 10px; justify-content: flex-end; }
  .btn { border: 0; border-radius: 999px; padding: 10px 18px; font-weight: 700; font-size: 13px; cursor: pointer; text-decoration: none; }
  .btn-primary { background: #04120a; color: #c8f751; }
  .btn-light { background: #fff; color: #04120a; border: 1px solid rgba(4,18,10,.15); }
  @media print {
    body { background: #fff; padding: 0; }
    .actions { display: none; }
    .sheet { box-shadow: none; border-radius: 0; max-width: none; }
    .top { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  }
  @media (max-width: 600px) { .grid { grid-template-columns: 1fr; } .body, .top { padding: 20px; } }
</style>
</head>
<body>
  <div class="actions">
    <a class="btn btn-light" href="${base}/api/invoice/${encodeURIComponent(order.reference)}.pdf?key=${esc(settings.invoiceKey || '')}">Download PDF</a>
    <button class="btn btn-primary" onclick="window.print()">Print invoice</button>
  </div>
  <div class="sheet">
    <div class="top">
      <div class="brand">
        <img src="${base}${esc(settings.logo || '/brand/logo.webp')}" alt="Logo" />
        <div>
          <h1>${esc(settings.shopName)}</h1>
          <p>${esc(settings.address)}${settings.city ? `, ${esc(settings.city)}` : ''}</p>
          <p>Phone: ${esc(settings.phone)} · WhatsApp: ${esc(settings.whatsappNumber)} · ${esc(settings.openingHours)}</p>
        </div>
      </div>
      <div class="inv">
        <strong>INVOICE</strong>
        ${esc(order.invoiceNumber || `INV-${order.reference}`)}<br/>
        Order ID: ${esc(order.reference)}<br/>
        Date: ${esc(formatDateTime(order.createdAt))}
      </div>
    </div>
    <div class="body">
      <div class="grid">
        <div class="card">
          <h3>Billed to</h3>
          <strong>${esc(c.name)}</strong><br/>
          ${esc(c.phone)}<br/>
          ${esc(fullAddress(c))}
        </div>
        <div class="card">
          <h3>Payment &amp; delivery</h3>
          Payment method: <strong>${esc(paymentLabel(order.paymentMethod))}</strong><br/>
          Payment status: <strong>${esc(String(order.paymentStatus || 'pending').toUpperCase())}</strong><br/>
          Order status: <strong>${esc(order.status)}</strong><br/>
          Slot: ${esc(order.slot || 'Today, within 1 hour')}
        </div>
      </div>
      <table>
        <thead>
          <tr><th>#</th><th>Product</th><th>Quantity</th><th>Unit price</th><th class="right">Subtotal</th></tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
      <div class="totals">
        <div><span>Subtotal</span><span>${money(order.subtotal)}</span></div>
        <div><span>Discount${order.couponCode ? ` (${esc(order.couponCode)})` : ''}</span><span>− ${money(order.discount)}</span></div>
        <div><span>Delivery charges</span><span>${order.deliveryFee > 0 ? money(order.deliveryFee) : 'FREE'}</span></div>
        <div class="grand"><span>Grand total</span><span>${money(order.total)}</span></div>
      </div>
      ${order.instructions ? `<p style="font-size:12px;color:#475467;margin-top:16px"><strong>Customer instructions:</strong> ${esc(order.instructions)}</p>` : ''}
      <div class="foot">
        <span>Thank you for shopping fresh with ${esc(settings.shopName)}.</span>
        <span>Prices shown are locked at the time of order.</span>
      </div>
    </div>
  </div>
</body>
</html>`;
}

/** Streams a printable A4 PDF invoice. */
export function streamInvoicePdf(order, settings, res) {
  const doc = new PDFDocument({ size: 'A4', margin: 42 });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${order.invoiceNumber || `INV-${order.reference}`}.pdf"`);
  doc.pipe(res);

  const green = '#04120A';
  const muted = '#667085';
  const c = order.customer ?? {};
  const left = 42;
  const right = 553;

  // Header band
  doc.rect(0, 0, 595, 112).fill(green);
  doc.fillColor('#C8F751').font('Helvetica-Bold').fontSize(9).text('TAX / RETAIL INVOICE', left, 28);
  doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(20).text(settings.shopName || 'Bagwan Sabji Bhandaar', left, 42);
  doc.fillColor('#B8C4BC').font('Helvetica').fontSize(9).text(settings.address || '', left, 70, { width: 300 });
  doc.text(`Phone: ${settings.phone || ''}  |  WhatsApp: ${settings.whatsappNumber || ''}`, left, 83, { width: 300 });
  doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(16).text('INVOICE', 400, 34, { width: 153, align: 'right' });
  doc.fillColor('#C8F751').font('Helvetica-Bold').fontSize(10).text(order.invoiceNumber || `INV-${order.reference}`, 360, 57, { width: 193, align: 'right' });
  doc.fillColor('#B8C4BC').font('Helvetica').fontSize(8.5).text(`Order ID: ${order.reference}`, 360, 72, { width: 193, align: 'right' });
  doc.text(formatDateTime(order.createdAt), 360, 84, { width: 193, align: 'right' });

  // Billed to
  let y = 134;
  doc.fillColor(muted).font('Helvetica-Bold').fontSize(8).text('BILLED TO', left, y);
  doc.fillColor('#10261A').font('Helvetica-Bold').fontSize(11).text(c.name || 'Customer', left, y + 13);
  doc.font('Helvetica').fontSize(9).fillColor('#344054');
  doc.text(c.phone || '', left, y + 28);
  doc.text(fullAddress(c) || '-', left, y + 41, { width: 300 });

  doc.fillColor(muted).font('Helvetica-Bold').fontSize(8).text('PAYMENT & DELIVERY', 360, y);
  doc.fillColor('#10261A').font('Helvetica').fontSize(9);
  doc.text(`Payment method: ${paymentLabel(order.paymentMethod)}`, 360, y + 13);
  doc.text(`Payment status: ${String(order.paymentStatus || 'pending').toUpperCase()}`, 360, y + 26);
  doc.text(`Order status: ${order.status}`, 360, y + 39);
  doc.text(`Slot: ${order.slot || 'Today, within 1 hour'}`, 360, y + 52, { width: 193 });

  // Table header
  y = 218;
  doc.rect(left, y, right - left, 22).fill('#F1F5F0');
  doc.fillColor(green).font('Helvetica-Bold').fontSize(8);
  doc.text('#', left + 6, y + 7);
  doc.text('PRODUCT', left + 24, y + 7);
  doc.text('QUANTITY', left + 200, y + 7);
  doc.text('UNIT PRICE', left + 312, y + 7);
  doc.text('SUBTOTAL', left + 410, y + 7, { width: 98, align: 'right' });
  y += 30;

  doc.font('Helvetica').fontSize(9.5).fillColor('#10261A');
  (order.items ?? []).forEach((item, index) => {
    if (y > 720) {
      doc.addPage();
      y = 50;
    }
    const u = unitText(item);
    doc.font('Helvetica').fillColor(muted).text(String(index + 1), left + 6, y);
    doc.fillColor('#10261A').font('Helvetica-Bold').text(item.name, left + 24, y, { width: 168 });
    doc.font('Helvetica').fillColor('#344054').text(formatQty(item, item.quantity), left + 200, y, { width: 105 });
    doc.text(`${moneyPdf(item.unitPrice)} / ${u}`, left + 312, y, { width: 90 });
    doc.fillColor('#10261A').font('Helvetica-Bold').text(moneyPdf(item.lineTotal), left + 410, y, { width: 98, align: 'right' });
    y += 20;
    doc.moveTo(left, y - 6).lineTo(right, y - 6).lineWidth(0.5).strokeColor('#E4E7EC').stroke();
  });

  // Totals
  y += 12;
  const totalRows = [
    ['Subtotal', moneyPdf(order.subtotal)],
    [`Discount${order.couponCode ? ` (${order.couponCode})` : ''}`, `- ${moneyPdf(order.discount)}`],
    ['Delivery charges', order.deliveryFee > 0 ? moneyPdf(order.deliveryFee) : 'FREE']
  ];
  doc.font('Helvetica').fontSize(9.5);
  totalRows.forEach(([label, value]) => {
    doc.fillColor('#475467').text(label, 340, y, { width: 100 });
    doc.fillColor('#10261A').text(value, 440, y, { width: 113, align: 'right' });
    y += 16;
  });
  doc.moveTo(340, y + 2).lineTo(right, y + 2).lineWidth(1).strokeColor(green).stroke();
  y += 10;
  doc.font('Helvetica-Bold').fontSize(12).fillColor(green).text('GRAND TOTAL', 340, y);
  doc.text(moneyPdf(order.total), 440, y, { width: 113, align: 'right' });

  if (order.instructions) {
    doc.font('Helvetica').fontSize(9).fillColor('#475467').text(`Customer instructions: ${order.instructions}`, left, y + 40, { width: 280 });
  }

  doc.font('Helvetica').fontSize(8).fillColor(muted).text(
    `Thank you for shopping fresh with ${settings.shopName || 'Bagwan Sabji Bhandaar'}. Prices are locked at the time of order.`,
    left,
    790,
    { width: right - left, align: 'center' }
  );
  doc.end();
}

export { esc };
