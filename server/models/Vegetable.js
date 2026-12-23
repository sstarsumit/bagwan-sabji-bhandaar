import mongoose from 'mongoose';

/**
 * Product schema (vegetables and fruits).
 * Stored in the `vegetables` collection for backwards compatibility.
 * Quantity fields are in internal units: grams for weight products,
 * pieces for piece products.
 */
const productSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true },
    emoji: { type: String, default: '🥕' },
    image: { type: String, default: '' },
    color: { type: String, default: '#56A64B' },
    tagline: { type: String, default: '' },
    description: { type: String, default: '' },

    // Health benefits shown in product details (per 100 g).
    benefits: { type: [String], default: [] },
    nutrition: {
      type: {
        serving: { type: String, default: '100 g' },
        calories: { type: String, default: '' },
        protein: { type: String, default: '' },
        carbs: { type: String, default: '' },
        fibre: { type: String, default: '' },
        fat: { type: String, default: '' },
        vitamins: { type: String, default: '' },
        minerals: { type: String, default: '' },
        omega: { type: String, default: '' }
      },
      default: null
    },

    // price is per kg for weight products, per piece/bunch for piece products
    price: { type: Number, required: true, min: 0 },
    costPrice: { type: Number, default: 0, min: 0 },
    saleType: { type: String, enum: ['weight', 'piece'], default: 'weight' },
    unit: { type: String, default: 'kg' },
    presets: { type: [Number], default: [250, 500, 750, 1000] },
    minQty: { type: Number, default: 250, min: 1 },
    stepQty: { type: Number, default: 250, min: 1 },
    maxQty: { type: Number, default: null },

    category: { type: String, required: true, index: true },
    weightKg: { type: Number, default: 1 },
    origin: { type: String, default: 'Local farm' },
    freshness: { type: String, default: 'Picked today' },

    stockKg: { type: Number, default: 0, min: 0 }, // weight products (kg)
    stockQty: { type: Number, default: 0, min: 0 }, // piece products (pieces)
    lowStockThreshold: { type: Number, default: 2000, min: 0 },

    inStock: { type: Boolean, default: true },
    enabled: { type: Boolean, default: true },
    seasonal: { type: Boolean, default: false },
    popular: { type: Boolean, default: false },
    freshlyArrived: { type: Boolean, default: false },

    rating: { type: Number, default: 4.7, min: 0, max: 5 },
    reviews: { type: Number, default: 0 }
  },
  { timestamps: true }
);

productSchema.virtual('available').get(function available() {
  return this.enabled !== false && this.inStock && (this.stockKg > 0 || this.stockQty > 0);
});

productSchema.set('toJSON', { virtuals: true });

export const Product = mongoose.models.Product || mongoose.model('Product', productSchema, 'vegetables');
export const Vegetable = Product;
