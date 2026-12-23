import mongoose from 'mongoose';
import { ADMIN_ROLE_KEYS } from '../config/roles.js';

const addressSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    label: { type: String, default: 'Home' },
    line1: { type: String, required: true },
    line2: { type: String, default: '' },
    city: { type: String, default: '' },
    state: { type: String, default: '' },
    pincode: { type: String, default: '' },
    landmark: { type: String, default: '' },
    houseNumber: { type: String, default: '' },
    street: { type: String, default: '' },
    locality: { type: String, default: '' },
    fullAddress: { type: String, default: '' },
    latitude: { type: Number, default: null },
    longitude: { type: Number, default: null },
    isDefault: { type: Boolean, default: false }
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    phone: { type: String, default: '', trim: true },
    passwordHash: { type: String, required: true, select: false },
    addresses: { type: [addressSchema], default: [] },
    role: { type: String, enum: ['customer', 'admin'], default: 'customer', index: true },
    // Staff permission level. null for customers.
    adminRole: { type: String, enum: [...ADMIN_ROLE_KEYS, null], default: null }
  },
  { timestamps: true }
);

/** Shape sent to the browser — never includes the hash. */
userSchema.methods.toPublic = function toPublic() {
  return {
    id: String(this._id),
    name: this.name,
    email: this.email,
    phone: this.phone,
    role: this.role,
    adminRole: this.adminRole ?? null,
    addresses: this.addresses.map(address => ({
      id: address.id,
      label: address.label,
      line1: address.line1,
      line2: address.line2,
      city: address.city,
      state: address.state,
      pincode: address.pincode,
      landmark: address.landmark,
      houseNumber: address.houseNumber,
      street: address.street,
      locality: address.locality,
      fullAddress: address.fullAddress,
      latitude: address.latitude ?? null,
      longitude: address.longitude ?? null,
      isDefault: address.isDefault
    })),
    createdAt: this.createdAt
  };
};

export const User = mongoose.models.User || mongoose.model('User', userSchema);
