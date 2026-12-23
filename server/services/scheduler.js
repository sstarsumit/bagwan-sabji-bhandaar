import { isDatabaseConnected } from '../config/db.js';
import { PriceHistory } from '../models/PriceHistory.js';
import { Product } from '../models/Vegetable.js';
import { emitAdmin } from '../realtime.js';

/** Publishes scheduled prices whose time has come. */
export async function applyDueScheduledPrices() {
  if (!isDatabaseConnected()) return 0;
  const due = await PriceHistory.find({
    status: 'scheduled',
    scheduledFor: { $lte: new Date() }
  }).limit(100);

  let applied = 0;
  for (const entry of due) {
    await Product.updateOne({ id: entry.productId }, { $set: { price: entry.newPrice } });
    entry.status = 'applied';
    entry.appliedAt = new Date();
    await entry.save();
    applied += 1;
    emitAdmin('price:updated', { productId: entry.productId, price: entry.newPrice });
  }
  if (applied > 0) emitAdmin('prices:updated', { applied });
  return applied;
}

let timer = null;

export function startScheduler() {
  if (timer) return;
  timer = setInterval(() => {
    applyDueScheduledPrices().catch(error => console.error('[scheduler]', error.message));
  }, 30_000);
  timer.unref?.();
  applyDueScheduledPrices().catch(() => {});
}

export function stopScheduler() {
  if (timer) clearInterval(timer);
  timer = null;
}
