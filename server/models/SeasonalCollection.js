import mongoose from 'mongoose';

const seasonalCollectionSchema = new mongoose.Schema(
  {
    season: { type: String, required: true, unique: true, index: true },
    title: { type: String, default: '' },
    headline: { type: String, default: '' },
    description: { type: String, default: '' },
    bannerImage: { type: String, default: '' },
    productIds: { type: [String], default: [] },
    animationEnabled: { type: Boolean, default: true },
    discountPercent: { type: Number, default: 0, min: 0, max: 90 },
    autoSchedule: { type: Boolean, default: false },
    startDate: { type: Date, default: null },
    endDate: { type: Date, default: null },
    active: { type: Boolean, default: false },
    published: { type: Boolean, default: false },
    updatedBy: { type: String, default: '' }
  },
  { timestamps: true }
);

export const SeasonalCollection =
  mongoose.models.SeasonalCollection ||
  mongoose.model('SeasonalCollection', seasonalCollectionSchema);
