import { isDatabaseConnected } from './config/db.js';
import { Product } from './models/Vegetable.js';
import { VEGETABLES } from './data/catalog.js';
import { normalizeProduct } from './lib/quantity.js';
import { ensureRecipes } from './repositories/recipeRepo.js';
import { ensureSeasonalCollections } from './repositories/seasonalRepo.js';

/**
 * Makes sure every catalog product exists and has quantity configuration.
 * Never overwrites prices or stock that the owner has changed.
 */
export async function ensureCatalog() {
  if (!isDatabaseConnected()) return;

  for (const item of VEGETABLES) {
    const normalized = normalizeProduct(item);
    const existing = await Product.findOne({ id: normalized.id }).lean();
    if (!existing) {
      await Product.create(normalized);
      continue;
    }
    // Add health and nutrition details to products that do not have them yet.
    if (!existing.nutrition || !Array.isArray(existing.benefits) || existing.benefits.length === 0) {
      await Product.updateOne(
        { id: normalized.id },
        {
          $set: {
            nutrition: normalized.nutrition ?? null,
            benefits: normalized.benefits ?? []
          }
        }
      );
    }

    // Older documents may predate saleType / quantity config.
    if (existing.saleType === undefined) {
      const { _id, createdAt, updatedAt, ...rest } = existing;
      await Product.updateOne(
        { id: normalized.id },
        {
          $set: {
            saleType: normalized.saleType,
            unit: normalized.unit,
            presets: normalized.presets,
            minQty: normalized.minQty,
            stepQty: normalized.stepQty,
            maxQty: normalized.maxQty,
            stockQty: normalized.stockQty,
            lowStockThreshold: normalized.lowStockThreshold,
            enabled: existing.enabled !== false,
            freshlyArrived: Boolean(normalized.freshlyArrived)
          }
        }
      );
      void rest;
    }
  }

  await ensureRecipes();
  await ensureSeasonalCollections();
}
