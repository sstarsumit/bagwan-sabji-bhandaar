import mongoose from 'mongoose';

const adminSessionSchema = new mongoose.Schema(
  {
    jti: { type: String, required: true, unique: true, index: true },
    userId: { type: String, required: true, index: true },
    adminRole: { type: String, required: true },
    expiresAt: { type: Date, required: true }
  },
  { timestamps: true }
);

// MongoDB removes expired sessions automatically.
adminSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const AdminSession =
  mongoose.models.AdminSession || mongoose.model('AdminSession', adminSessionSchema);
