import { isDatabaseConnected } from '../config/db.js';
import { Recipe } from '../models/Recipe.js';
import { DEFAULT_RECIPES } from '../data/content.js';

const seedMemory = () =>
  DEFAULT_RECIPES.map(recipe => ({
    ...recipe,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  }));

const memory = { recipes: seedMemory() };

export function slugifyRecipe(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 70);
}

function cleanNutrition(n) {
  if (!n) return null;
  const pick = key => {
    if (n[key] === null || n[key] === undefined || n[key] === '') return null;
    const num = Number(n[key]);
    return Number.isFinite(num) ? num : null;
  };
  const values = {
    calories: pick('calories'),
    protein: pick('protein'),
    carbs: pick('carbs'),
    fat: pick('fat'),
    fiber: pick('fiber'),
    verified: Boolean(n.verified)
  };
  const hasAny = ['calories', 'protein', 'carbs', 'fat', 'fiber'].some(key => values[key] !== null);
  return hasAny ? values : null;
}

export function normalizeRecipe(doc) {
  if (!doc) return null;
  const r = { ...doc };
  delete r._id;
  delete r.__v;
  r.slug = r.slug || '';
  r.title = r.title || 'Untitled recipe';
  r.description = r.description || '';
  r.image = r.image || '/produce/tomato.jpg';
  r.mealType = r.mealType || 'lunch';
  r.categories = Array.isArray(r.categories) ? r.categories : [];
  r.seasons = Array.isArray(r.seasons) ? r.seasons : [];
  r.difficulty = r.difficulty || 'easy';
  r.prepMinutes = Number(r.prepMinutes) || 0;
  r.cookMinutes = Number(r.cookMinutes) || 0;
  r.servings = Number(r.servings) || 2;
  r.ingredients = (Array.isArray(r.ingredients) ? r.ingredients : []).map(item => ({
    productId: item.productId || '',
    name: item.name || '',
    quantity: Number(item.quantity) || 0,
    unit: item.unit || 'g',
    note: item.note || ''
  }));
  r.steps = (Array.isArray(r.steps) ? r.steps : []).map(step => String(step || '')).filter(Boolean);
  r.relatedProductIds = Array.isArray(r.relatedProductIds) ? r.relatedProductIds : [];
  r.published = Boolean(r.published);
  r.nutrition = cleanNutrition(r.nutrition);
  return r;
}

export async function listRecipes(filters = {}, { includeUnpublished = false } = {}) {
  let items;
  if (isDatabaseConnected()) {
    const docs = await Recipe.find({}).sort({ updatedAt: -1 }).lean();
    items = docs.map(normalizeRecipe);
  } else {
    items = memory.recipes.map(normalizeRecipe);
  }
  if (!includeUnpublished) items = items.filter(r => r.published);

  const { q, mealType, difficulty, category, season, productId } = filters;
  if (q) {
    const needle = String(q).trim().toLowerCase();
    items = items.filter(
      r =>
        r.title.toLowerCase().includes(needle) ||
        r.description.toLowerCase().includes(needle) ||
        r.ingredients.some(i => i.name.toLowerCase().includes(needle))
    );
  }
  if (mealType) items = items.filter(r => r.mealType === mealType);
  if (difficulty) items = items.filter(r => r.difficulty === difficulty);
  if (category) items = items.filter(r => r.categories.includes(category));
  if (season) items = items.filter(r => r.seasons.includes(season));
  if (productId) {
    items = items.filter(
      r => r.ingredients.some(i => i.productId === productId) || r.relatedProductIds.includes(productId)
    );
  }
  return items.sort((a, b) => new Date(b.updatedAt || 0) - new Date(a.updatedAt || 0));
}

export async function getRecipe(slug, { includeUnpublished = false } = {}) {
  if (!slug) return null;
  let doc = null;
  if (isDatabaseConnected()) {
    doc = await Recipe.findOne({ slug }).lean();
  } else {
    doc = memory.recipes.find(r => r.slug === slug) ?? null;
  }
  if (!doc) return null;
  if (!includeUnpublished && !doc.published) return null;
  return normalizeRecipe(doc);
}

export async function createRecipe(input) {
  const doc = normalizeRecipe({
    ...input,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  });
  if (isDatabaseConnected()) {
    const exists = await Recipe.findOne({ slug: doc.slug }).lean();
    if (exists) throw Object.assign(new Error(`A recipe with this address "${doc.slug}" already exists`), { status: 409 });
    const created = await Recipe.create(doc);
    return normalizeRecipe(created.toObject());
  }
  if (memory.recipes.some(r => r.slug === doc.slug)) {
    throw Object.assign(new Error(`A recipe with this address "${doc.slug}" already exists`), { status: 409 });
  }
  memory.recipes.unshift(doc);
  return normalizeRecipe(doc);
}

export async function updateRecipe(slug, patch) {
  const current = await getRecipe(slug, { includeUnpublished: true });
  if (!current) return null;
  const next = normalizeRecipe({ ...current, ...patch, slug: current.slug });
  next.updatedAt = new Date().toISOString();

  if (isDatabaseConnected()) {
    const { slug: _slug, ...update } = next;
    void _slug;
    const updated = await Recipe.findOneAndUpdate({ slug }, { $set: update }, { new: true }).lean();
    return normalizeRecipe(updated);
  }
  const index = memory.recipes.findIndex(r => r.slug === slug);
  if (index === -1) return null;
  memory.recipes[index] = next;
  return normalizeRecipe(next);
}

export async function deleteRecipe(slug) {
  if (isDatabaseConnected()) {
    const result = await Recipe.deleteOne({ slug });
    return result.deletedCount > 0;
  }
  const index = memory.recipes.findIndex(r => r.slug === slug);
  if (index === -1) return false;
  memory.recipes.splice(index, 1);
  return true;
}

/** Adds default recipes when the collection is empty (first start / seed). */
export async function ensureRecipes() {
  if (!isDatabaseConnected()) return;
  const count = await Recipe.countDocuments();
  if (count > 0) return;
  await Recipe.insertMany(DEFAULT_RECIPES);
}
