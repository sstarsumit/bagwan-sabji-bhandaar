import mongoose from 'mongoose';

const shopSettingsSchema = new mongoose.Schema(
  {
    key: { type: String, default: 'shop', unique: true },
    shopName: { type: String, default: 'Bagwan Sabji Bhandaar' },
    logo: { type: String, default: '/brand/logo.webp' },
    phone: { type: String, default: '+917610949115' },
    whatsappNumber: { type: String, default: '917610949115' },
    address: { type: String, default: 'A-95, Shop No. 5, Vijay Nagar, Kartarpur, Gopal Pura Mode, Jaipur, Rajasthan 302006' },
    city: { type: String, default: 'Jaipur' },
    openingHours: { type: String, default: 'Mon–Sat, 7:00 am – 8:00 pm' },
    publicUrl: { type: String, default: '' },

    // Exact shop location. Distance checks stay off until both are set.
    shopLat: { type: Number, default: null },
    shopLng: { type: Number, default: null },

    deliveryRadiusKm: { type: Number, default: 2, min: 0 },
    freeDeliveryWithinKm: { type: Number, default: 2, min: 0 },
    deliveryFee: { type: Number, default: 29, min: 0 },
    minOrderValue: { type: Number, default: 50, min: 0 },
    freeDeliveryAbove: { type: Number, default: 50, min: 0 },

    paymentOptions: { type: [String], default: ['cod'] },
    upiId: { type: String, default: '' },

    notificationPrefs: {
      sound: { type: Boolean, default: true },
      ownerWhatsapp: { type: Boolean, default: true },
      customerWhatsapp: { type: Boolean, default: true }
    }
  },
  { timestamps: true }
);

export const ShopSettings =
  mongoose.models.ShopSettings || mongoose.model('ShopSettings', shopSettingsSchema);
