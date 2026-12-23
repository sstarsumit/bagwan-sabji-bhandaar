import { Router } from 'express';
import { getSettings } from '../repositories/settingsRepo.js';

const router = Router();

/** Public shop settings the storefront needs (no secrets). */
router.get('/', async (_req, res, next) => {
  try {
    const s = await getSettings();
    res.json({
      data: {
        shopName: s.shopName,
        logo: s.logo,
        phone: s.phone,
        whatsappNumber: s.whatsappNumber,
        address: s.address,
        city: s.city,
        openingHours: s.openingHours,
        shopLat: s.shopLat ?? null,
        shopLng: s.shopLng ?? null,
        deliveryRadiusKm: s.deliveryRadiusKm,
        freeDeliveryWithinKm: s.freeDeliveryWithinKm,
        deliveryFee: s.deliveryFee,
        minOrderValue: s.minOrderValue,
        freeDeliveryAbove: s.freeDeliveryAbove,
        paymentOptions: s.paymentOptions,
        upiId: s.upiId
      }
    });
  } catch (error) {
    next(error);
  }
});

export default router;
