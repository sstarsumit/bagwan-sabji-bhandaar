import mongoose from 'mongoose';

export const ORDER_STATUSES = [
  'NEW',
  'ACCEPTED',
  'PACKING',
  'READY',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
  'CANCELLED',
  'REJECTED'
];

export const ACTIVE_STATUSES = ['NEW', 'ACCEPTED', 'PACKING', 'READY', 'OUT_FOR_DELIVERY'];

/**
 * Each item is a price snapshot taken when the order is created.
 * Later price changes never touch this snapshot.
 */
const orderItemSchema = new mongoose.Schema(
  {
    productId: { type: String, required: true },
    name: { type: String, required: true },
    image: { type: String, default: '' },
    emoji: { type: String, default: '🥕' },
    saleType: { type: String, enum: ['weight', 'piece'], default: 'weight' },
    unit: { type: String, default: 'kg' },
    quantity: { type: Number, required: true, min: 1 }, // grams or pieces
    unitPrice: { type: Number, required: true, min: 0 }, // per kg or per piece
    lineTotal: { type: Number, required: true, min: 0 }
  },
  { _id: false }
);

const historySchema = new mongoose.Schema(
  {
    status: { type: String, required: true },
    at: { type: Date, default: Date.now },
    by: { type: String, default: '' },
    byName: { type: String, default: '' },
    note: { type: String, default: '' }
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    userId: { type: String, default: '', index: true },
    reference: { type: String, required: true, unique: true, index: true },
    idempotencyKey: { type: String, unique: true, sparse: true },
    invoiceNumber: { type: String, default: '' },

    items: { type: [orderItemSchema], required: true },
    subtotal: { type: Number, required: true, min: 0 },
    discount: { type: Number, default: 0, min: 0 },
    couponCode: { type: String, default: '' },
    deliveryFee: { type: Number, default: 0, min: 0 },
    total: { type: Number, required: true, min: 0 },

    customer: {
      name: { type: String, default: 'Guest' },
      phone: { type: String, default: '' },
      house: { type: String, default: '' },
      street: { type: String, default: '' },
      locality: { type: String, default: '' },
      landmark: { type: String, default: '' },
      city: { type: String, default: '' },
      state: { type: String, default: '' },
      pincode: { type: String, default: '' },
      address: { type: String, default: '' },
      latitude: { type: Number, default: null },
      longitude: { type: Number, default: null }
    },
    instructions: { type: String, default: '' },
    slot: { type: String, default: 'Today, within 1 hour' },
    distanceKm: { type: Number, default: 0 },

    paymentMethod: { type: String, enum: ['cod', 'upi'], default: 'cod' },
    paymentStatus: {
      type: String,
      enum: ['pending', 'paid', 'failed', 'refunded'],
      default: 'pending'
    },

    status: {
      type: String,
      enum: ORDER_STATUSES,
      default: 'NEW',
      index: true
    },
    statusReason: { type: String, default: '' },
    statusHistory: { type: [historySchema], default: [] },

    deliveryPersonId: { type: String, default: '' },
    deliveryPersonName: { type: String, default: '' },
    deliveryPersonPhone: { type: String, default: '' },
    assignedAt: { type: Date, default: null },
    deliveredAt: { type: Date, default: null },

    stockDeducted: { type: Boolean, default: true },
    source: { type: String, enum: ['web', 'whatsapp', 'phone'], default: 'web' }
  },
  { timestamps: true }
);

orderSchema.index({ createdAt: -1 });
orderSchema.index({ 'customer.phone': 1 });

export const Order = mongoose.models.Order || mongoose.model('Order', orderSchema);
