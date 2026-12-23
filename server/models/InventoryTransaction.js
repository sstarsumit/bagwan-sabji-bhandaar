import mongoose from 'mongoose';

const inventoryTransactionSchema = new mongoose.Schema(
  {
    productId: { type: String, required: true, index: true },
    productName: { type: String, required: true },
    saleType: { type: String, default: 'weight' },
    unit: { type: String, default: 'kg' },
    type: {
      type: String,
      enum: ['order', 'restock', 'adjust', 'cancel', 'reject', 'create'],
      default: 'adjust'
    },
    delta: { type: Number, required: true }, // internal units: grams or pieces
    before: { type: Number, default: 0 },
    after: { type: Number, default: 0 },
    reason: { type: String, default: '' },
    orderRef: { type: String, default: '' },
    adminId: { type: String, default: '' },
    adminName: { type: String, default: '' }
  },
  { timestamps: true }
);

inventoryTransactionSchema.index({ createdAt: -1 });

export const InventoryTransaction =
  mongoose.models.InventoryTransaction ||
  mongoose.model('InventoryTransaction', inventoryTransactionSchema);
