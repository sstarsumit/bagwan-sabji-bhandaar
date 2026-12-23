import mongoose from 'mongoose';

const notificationLogSchema = new mongoose.Schema(
  {
    channel: { type: String, enum: ['whatsapp'], default: 'whatsapp' },
    to: { type: String, default: '' },
    recipientType: { type: String, enum: ['owner', 'customer'], default: 'owner' },
    event: { type: String, default: 'order_new' },
    orderRef: { type: String, default: '', index: true },
    message: { type: String, default: '' },
    templateName: { type: String, default: '' },
    status: { type: String, enum: ['sent', 'failed', 'skipped'], default: 'skipped', index: true },
    providerId: { type: String, default: '' },
    error: { type: String, default: '' },
    attempts: { type: Number, default: 1 },
    lastAttemptAt: { type: Date, default: Date.now }
  },
  { timestamps: true }
);

notificationLogSchema.index({ createdAt: -1 });

export const NotificationLog =
  mongoose.models.NotificationLog || mongoose.model('NotificationLog', notificationLogSchema);
