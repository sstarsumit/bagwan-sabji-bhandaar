import mongoose from 'mongoose';

const priceHistorySchema = new mongoose.Schema(
  {
    productId: { type: String, required: true, index: true },
    productName: { type: String, required: true },
    saleType: { type: String, default: 'weight' },
    unit: { type: String, default: 'kg' },
    oldPrice: { type: Number, required: true },
    newPrice: { type: Number, required: true },
    changedBy: { type: String, default: '' },
    changedByName: { type: String, default: '' },
    changedByRole: { type: String, default: '' },
    source: {
      type: String,
      enum: ['manual', 'bulk', 'scheduled', 'restore', 'seed'],
      default: 'manual'
    },
    status: {
      type: String,
      enum: ['applied', 'scheduled', 'cancelled'],
      default: 'applied',
      index: true
    },
    scheduledFor: { type: Date, default: null },
    appliedAt: { type: Date, default: null }
  },
  { timestamps: true }
);

priceHistorySchema.index({ createdAt: -1 });

export const PriceHistory =
  mongoose.models.PriceHistory || mongoose.model('PriceHistory', priceHistorySchema);
