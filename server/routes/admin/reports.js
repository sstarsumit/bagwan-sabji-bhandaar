import { Router } from 'express';
import { listOrdersInRange } from '../../repositories/orderRepo.js';
import { listAllProducts } from '../../repositories/productRepo.js';
import { availableUnits, formatQty } from '../../lib/quantity.js';

const router = Router();

const dayKey = date => {
  const d = new Date(date);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

function resolveRange(query) {
  const now = new Date();
  const to = query.to ? new Date(query.to) : now;
  const from = query.from ? new Date(query.from) : new Date(now.getTime() - 6 * 24 * 3600 * 1000);
  if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) {
    return { error: 'Invalid date range' };
  }
  if (from > to) return { error: 'From date must be before To date' };
  // Include the whole "to" day.
  const toEnd = new Date(to);
  toEnd.setHours(23, 59, 59, 999);
  from.setHours(0, 0, 0, 0);
  return { from, to: toEnd };
}

const money = value => `₹${Number(value || 0).toFixed(2)}`;

async function buildReport(from, to) {
  const [ordersRaw, products] = await Promise.all([
    listOrdersInRange(from.toISOString(), to.toISOString()),
    listAllProducts()
  ]);
  const orders = [...ordersRaw].sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
  const valid = orders.filter(o => o.status !== 'CANCELLED' && o.status !== 'REJECTED');
  const cancelled = orders.filter(o => ['CANCELLED', 'REJECTED'].includes(o.status));

  const productMap = new Map(products.map(p => [p.id, p]));
  const revenue = valid.reduce((sum, o) => sum + Number(o.total || 0), 0);
  const productRevenue = valid.reduce((sum, o) => sum + Number(o.subtotal || 0) - Number(o.discount || 0), 0);
  const totalDiscount = valid.reduce((sum, o) => sum + Number(o.discount || 0), 0);
  const totalDelivery = valid.reduce((sum, o) => sum + Number(o.deliveryFee || 0), 0);

  // Daily series
  const dayMap = new Map();
  for (let d = new Date(from); d <= to; d.setDate(d.getDate() + 1)) {
    dayMap.set(dayKey(d), { date: dayKey(d), label: d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }), orders: 0, revenue: 0 });
  }
  for (const order of valid) {
    const bucket = dayMap.get(dayKey(order.createdAt));
    if (bucket) {
      bucket.orders += 1;
      bucket.revenue = Number((bucket.revenue + Number(order.total || 0)).toFixed(2));
    }
  }

  // Product sales
  const sold = new Map();
  let grossProfit = 0;
  let costDataMissing = false;
  for (const order of valid) {
    for (const item of order.items) {
      const entry = sold.get(item.productId) ?? {
        productId: item.productId,
        name: item.name,
        saleType: item.saleType,
        unit: item.unit,
        quantity: 0,
        revenue: 0,
        orders: 0
      };
      entry.quantity += Number(item.quantity) || 0;
      entry.revenue = Number((entry.revenue + Number(item.lineTotal || 0)).toFixed(2));
      entry.orders += 1;
      sold.set(item.productId, entry);

      const product = productMap.get(item.productId);
      if (product) {
        const cost = Number(product.costPrice) || 0;
        if (cost <= 0) costDataMissing = true;
        if (item.saleType === 'piece') {
          grossProfit += (Number(item.unitPrice) - cost) * Number(item.quantity);
        } else {
          grossProfit += ((Number(item.unitPrice) - cost) * Number(item.quantity)) / 1000;
        }
      }
    }
  }

  const sales = [...sold.values()].map(entry => ({
    ...entry,
    quantityLabel: formatQty({ saleType: entry.saleType, unit: entry.unit }, entry.quantity)
  }));

  const bestSelling = [...sales].sort((a, b) => b.quantity - a.quantity || b.revenue - a.revenue).slice(0, 8);
  const lowSelling = products
    .filter(p => p.enabled !== false)
    .map(p => {
      const s = sold.get(p.id);
      return {
        productId: p.id,
        name: p.name,
        saleType: p.saleType,
        unit: p.unit,
        quantity: s?.quantity ?? 0,
        revenue: s?.revenue ?? 0,
        stockUnits: availableUnits(p),
        stockLabel: formatQty(p, availableUnits(p))
      };
    })
    .sort((a, b) => a.quantity - b.quantity)
    .slice(0, 8);

  const stockConsumption = sales
    .map(s => {
      const product = productMap.get(s.productId);
      return {
        ...s,
        remainingUnits: product ? availableUnits(product) : 0,
        remainingLabel: product ? formatQty(product, availableUnits(product)) : '-',
        price: product ? product.price : 0
      };
    })
    .sort((a, b) => b.quantity - a.quantity);

  const cancelledValue = cancelled.reduce((sum, o) => sum + Number(o.total || 0), 0);

  return {
    range: { from: from.toISOString(), to: to.toISOString() },
    totals: {
      orders: valid.length,
      allOrders: orders.length,
      revenue: Number(revenue.toFixed(2)),
      productRevenue: Number(productRevenue.toFixed(2)),
      averageOrderValue: valid.length ? Number((revenue / valid.length).toFixed(2)) : 0,
      cancelledOrders: cancelled.length,
      cancelledValue: Number(cancelledValue.toFixed(2)),
      totalDiscount: Number(totalDiscount.toFixed(2)),
      totalDelivery: Number(totalDelivery.toFixed(2)),
      estimatedGrossProfit: Number(grossProfit.toFixed(2)),
      costDataMissing
    },
    daily: [...dayMap.values()],
    bestSelling,
    lowSelling,
    stockConsumption,
    orders: valid
  };
}

function toCsv(rows) {
  return rows
    .map(row =>
      row
        .map(cell => {
          const text = String(cell ?? '');
          return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
        })
        .join(',')
    )
    .join('\r\n');
}

router.get('/', async (req, res, next) => {
  try {
    const range = resolveRange(req.query);
    if (range.error) return res.status(400).json({ error: range.error });
    const report = await buildReport(range.from, range.to);
    res.json({ data: report });
  } catch (error) {
    next(error);
  }
});

/** CSV export (opens in Excel). type=orders | products | daily */
router.get('/export', async (req, res, next) => {
  try {
    const range = resolveRange(req.query);
    if (range.error) return res.status(400).json({ error: range.error });
    const type = req.query.type || 'orders';
    const report = await buildReport(range.from, range.to);
    let rows = [];
    let filename = 'report';

    if (type === 'products') {
      filename = 'product-sales';
      rows = [
        ['Product', 'Unit', 'Quantity sold', 'Revenue (INR)'],
        ...report.stockConsumption.map(s => [s.name, s.unit, s.quantityLabel, s.revenue.toFixed(2)])
      ];
    } else if (type === 'daily') {
      filename = 'daily-sales';
      rows = [
        ['Date', 'Orders', 'Revenue (INR)'],
        ...report.daily.map(d => [d.date, d.orders, Number(d.revenue).toFixed(2)])
      ];
    } else {
      filename = 'orders';
      rows = [
        [
          'Order ID', 'Date', 'Customer', 'Phone', 'Address', 'Items', 'Subtotal', 'Discount',
          'Delivery', 'Total', 'Payment method', 'Payment status', 'Order status'
        ],
        ...report.orders.map(o => [
          o.reference,
          new Date(o.createdAt).toISOString(),
          o.customer.name,
          o.customer.phone,
          [o.customer.house, o.customer.street, o.customer.locality, o.customer.city, o.customer.pincode].filter(Boolean).join(', '),
          o.items.map(i => `${i.name} ${formatQty(i, i.quantity)}`).join('; '),
          Number(o.subtotal).toFixed(2),
          Number(o.discount).toFixed(2),
          Number(o.deliveryFee).toFixed(2),
          Number(o.total).toFixed(2),
          o.paymentMethod,
          o.paymentStatus,
          o.status
        ])
      ];
    }

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}-${dayKey(range.from)}_to_${dayKey(range.to)}.csv"`);
    res.send('\uFEFF' + toCsv(rows));
  } catch (error) {
    next(error);
  }
});

export { money };
export default router;
