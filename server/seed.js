import 'dotenv/config';
import { connectDatabase, disconnectDatabase } from './config/db.js';
import { Product } from './models/Vegetable.js';
import { VEGETABLES } from './data/catalog.js';
import { ShopSettings } from './models/ShopSettings.js';
import { DeliveryPerson } from './models/DeliveryPerson.js';
import { ensureOwner } from './repositories/userRepo.js';
import { normalizeProduct } from './lib/quantity.js';
import { ensureRecipes } from './repositories/recipeRepo.js';
import { ensureSeasonalCollections } from './repositories/seasonalRepo.js';

const connection = await connectDatabase();

if (!connection.connected) {
  console.log(`MongoDB not available (${connection.reason}).`);
  console.log('Nothing to seed — the API uses its in-memory store instead.');
  process.exit(0);
}

await Product.deleteMany({});
await Product.insertMany(VEGETABLES.map(item => normalizeProduct(item)));
const count = await Product.countDocuments();
console.log(`Seeded ${count} products into MongoDB.`);

const settings = await ShopSettings.findOne({ key: 'shop' }).lean();
if (!settings) {
  await ShopSettings.create({ key: 'shop' });
  console.log('Seeded default shop settings.');
}

const owner = await ensureOwner();
console.log(
  owner.created
    ? `Owner account ready: ${owner.email} (password from OWNER_PASSWORD or the default)`
    : `Owner account already exists: ${owner.email}`
);

// Demo delivery staff — clearly marked as demo, safe to delete from the admin panel.
const personCount = await DeliveryPerson.countDocuments();
if (personCount === 0) {
  await DeliveryPerson.insertMany([
    { name: 'Demo Rider 1', phone: '9000000001', active: true, isDemo: true },
    { name: 'Demo Rider 2', phone: '9000000002', active: true, isDemo: true }
  ]);
  console.log('Seeded 2 demo delivery persons (marked "demo").');
}

await ensureRecipes();
await ensureSeasonalCollections();
console.log('Recipes and seasonal collections are ready.');

await disconnectDatabase();
process.exit(0);
