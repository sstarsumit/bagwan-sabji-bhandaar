import mongoose from 'mongoose';

const deliveryPersonSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    phone: { type: String, required: true },
    active: { type: Boolean, default: true },
    isDemo: { type: Boolean, default: false },
    // Last live location sent from the delivery person's phone (admin Delivery tab).
    lastLatitude: { type: Number, default: null },
    lastLongitude: { type: Number, default: null },
    lastLocationAt: { type: Date, default: null }
  },
  { timestamps: true }
);

export const DeliveryPerson =
  mongoose.models.DeliveryPerson || mongoose.model('DeliveryPerson', deliveryPersonSchema);
