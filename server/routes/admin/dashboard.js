import { Router } from 'express';
import { listOrders } from '../../repositories/orderRepo.js';
import { listAllProducts } from '../../repositories/productRepo.js';
import { getSettings } from '../../repositories/settingsRepo.js';
import { whatsappStatus } from '../../services/whatsapp.js';
import { availableUnits } from '../../lib/quantity.js';
import { ACTIVE_STATUSES } from '../../models/Order.js';

const router = Router();

const startOfDay = (date = new Date()) => {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
};
const dayKey = date => {
  const d = new Date(date);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const isSale = order => order.status !== 'CANCELLED' && order.status !== 'REJECTED';

/** GET /api/admin/dashboard — live metrics computed from real orders and products. */
router.get('/', async (_req, res, next) => {
  try {
    const todayStart = startOfDay();
    const [todayOrders, allOrders, products, settings] = await Promise.all([
      listOrders({ limit: 5000, from: todayStart.toISOString() }),
      listOrders({ limit: 5000 }),
      listAllProducts(),
      getSettings()
    ]);

    const validToday = todayOrders.filter(isSale);
    const revenueToday = validToday.reduce((sum, order) => sum + Number(order.total || 0), 0);
    const pendingOrders = allOrders.filter(order => ACTIVE_STATUSES.includes(order.status));
    const completedToday = todayOrders.filter(order => order.status === 'DELIVERED');

    const lowStock = products
      .filter(p => p.enabled !== false && availableUnits(p) <= p.lowStockThreshold)
      .map(p => ({
        id: p.id,
        name: p.name,
        image: p.image,
        saleType: p.saleType,
        unit: p.unit,
        price: p.price,
        stockUnits: availableUnits(p),
        lowStockThreshold: p.lowStockThreshold,
        inStock: p.inStock
      }))
      .sort((a, b) => a.stockUnits - b.stockUnits);

    const availableProducts = products.filter(
      p => p.enabled !== false && p.inStock && availableUnits(p) > 0
    ).length;

    // Last 7 days sales overview
    const days = [];
    for (let i = 6; i >= 0; i -= 1) {
      const d = new Date(todayStart);
      d.setDate(d.getDate() - i);
      days.push({
        date: dayKey(d),
        label: d.toLocaleDateString('en-IN', { weekday: 'short' }),
        orders: 0,
        revenue: 0
      });
    }
    const byKey = Object.fromEntries(days.map(d => [d.date, d]));
    for (const order of allOrders) {
      if (!isSale(order)) continue;
      const bucket = byKey[dayKey(order.createdAt)];
      if (bucket) {
        bucket.orders += 1;
        bucket.revenue = Number((bucket.revenue + Number(order.total || 0)).toFixed(2));
      }
    }

    res.json({
      data: {
        metrics: {
          todayOrders: todayOrders.length,
          todayRevenue: Number(revenueToday.toFixed(2)),
          pendingOrders: pendingOrders.length,
          completedToday: completedToday.length,
          availableProducts,
          totalProducts: products.length,
          lowStockCount: lowStock.length
        },
        lowStock,
        recentOrders: allOrders.slice(0, 8),
        salesOverview: days,
        whatsapp: whatsappStatus(),
        shop: {
          shopName: settings.shopName,
          deliveryRadiusKm: settings.deliveryRadiusKm,
          freeDeliveryWithinKm: settings.freeDeliveryWithinKm,
          deliveryFee: settings.deliveryFee,
          minOrderValue: settings.minOrderValue,
          paymentOptions: settings.paymentOptions,
          openingHours: settings.openingHours
        }
      }
    });
  } catch (error) {
    next(error);
  }
});

export default router;
