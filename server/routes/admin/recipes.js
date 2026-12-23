import { Router } from 'express';
import {
  listRecipes,
  getRecipe,
  createRecipe,
  updateRecipe,
  deleteRecipe,
  slugifyRecipe
} from '../../repositories/recipeRepo.js';
import { getVegetable, listAllProducts } from '../../repositories/productRepo.js';
import {
  RECIPE_CATEGORIES,
  MEAL_TYPES,
  DIFFICULTIES,
  SEASONS,
  INGREDIENT_UNITS
} from '../../models/Recipe.js';

const router = Router();

const bad = message => Object.assign(new Error(message), { status: 400 });
const CATEGORY_IDS = RECIPE_CATEGORIES.map(c => c.id);
const clean = (value, max) => String(value ?? '').trim().slice(0, max);

async function productExists(id) {
  const product = await getVegetable(id, { includeDisabled: true });
  return Boolean(product);
}

/** Validates and cleans a recipe payload. Only whitelisted fields are saved. */
async function sanitizeRecipeBody(body, { partial = false } = {}) {
  const out = {};

  if (body.title !== undefined || !partial) {
    const title = clean(body.title, 100);
    if (title.length < 2) throw bad('Recipe name is required');
    out.title = title;
  }
  if (body.slug !== undefined || !partial) {
    const rawSlug = body.slug !== undefined && String(body.slug).trim() ? body.slug : body.title;
    const slug = slugifyRecipe(rawSlug);
    if (!slug) throw bad('Enter a valid recipe address (letters and numbers)');
    out.slug = slug;
  }
  if (body.description !== undefined) out.description = clean(body.description, 1000);
  if (body.image !== undefined) {
    const image = clean(body.image, 400);
    if (image && !/^(https?:\/\/|\/)/.test(image)) throw bad('Image must be an uploaded file or a valid URL');
    out.image = image;
  }
  if (body.mealType !== undefined || !partial) {
    const mealType = String(body.mealType || 'lunch');
    if (!MEAL_TYPES.includes(mealType)) throw bad('Choose a valid meal type');
    out.mealType = mealType;
  }
  if (body.difficulty !== undefined || !partial) {
    const difficulty = String(body.difficulty || 'easy');
    if (!DIFFICULTIES.includes(difficulty)) throw bad('Choose a valid difficulty');
    out.difficulty = difficulty;
  }
  if (body.categories !== undefined) {
    if (!Array.isArray(body.categories)) throw bad('Categories must be a list');
    out.categories = [...new Set(body.categories.map(String))].filter(c => CATEGORY_IDS.includes(c));
  }
  if (body.seasons !== undefined) {
    if (!Array.isArray(body.seasons)) throw bad('Seasons must be a list');
    out.seasons = [...new Set(body.seasons.map(String))].filter(s => SEASONS.includes(s));
  }
  for (const key of ['prepMinutes', 'cookMinutes']) {
    if (body[key] !== undefined) {
      const n = Number(body[key]);
      if (!Number.isFinite(n) || n < 0 || n > 1440) throw bad('Enter a valid time in minutes');
      out[key] = Math.round(n);
    }
  }
  if (body.servings !== undefined) {
    const n = Number(body.servings);
    if (!Number.isFinite(n) || n < 1 || n > 100) throw bad('Servings must be between 1 and 100');
    out.servings = Math.round(n);
  }

  if (body.ingredients !== undefined) {
    if (!Array.isArray(body.ingredients)) throw bad('Ingredients must be a list');
    if (body.ingredients.length > 60) throw bad('Too many ingredients');
    const list = [];
    for (const item of body.ingredients) {
      const name = clean(item?.name, 80);
      if (!name) throw bad('Every ingredient needs a name');
      const quantity = Number(item?.quantity);
      if (!Number.isFinite(quantity) || quantity <= 0 || quantity > 100000) {
        throw bad(`Enter a valid quantity for ${name}`);
      }
      const unit = String(item?.unit || 'g');
      if (!INGREDIENT_UNITS.includes(unit)) throw bad(`Choose a valid unit for ${name}`);
      const productId = clean(item?.productId, 60);
      if (productId && !(await productExists(productId))) {
        throw bad(`The shop product linked to ${name} was not found`);
      }
      list.push({ productId, name, quantity, unit, note: clean(item?.note, 120) });
    }
    out.ingredients = list;
  }

  if (body.steps !== undefined) {
    if (!Array.isArray(body.steps)) throw bad('Steps must be a list');
    const steps = body.steps.map(s => clean(s, 1000)).filter(Boolean);
    if (steps.length > 60) throw bad('Too many cooking steps');
    out.steps = steps;
  }

  if (body.nutrition !== undefined) {
    if (body.nutrition === null) {
      out.nutrition = null;
    } else {
      const n = body.nutrition ?? {};
      const num = key => {
        if (n[key] === null || n[key] === undefined || n[key] === '') return null;
        const value = Number(n[key]);
        if (!Number.isFinite(value) || value < 0 || value > 100000) throw bad(`Enter a valid nutrition value for ${key}`);
        return value;
      };
      out.nutrition = {
        calories: num('calories'),
        protein: num('protein'),
        carbs: num('carbs'),
        fat: num('fat'),
        fiber: num('fiber'),
        verified: Boolean(n.verified)
      };
    }
  }

  if (body.relatedProductIds !== undefined) {
    if (!Array.isArray(body.relatedProductIds)) throw bad('Related products must be a list');
    const ids = [...new Set(body.relatedProductIds.map(id => String(id)))].slice(0, 30);
    for (const id of ids) {
      if (!(await productExists(id))) throw bad(`Related product "${id}" was not found`);
    }
    out.relatedProductIds = ids;
  }

  if (body.published !== undefined) out.published = Boolean(body.published);
  return out;
}

/** GET /api/admin/recipes — all recipes, including drafts. */
router.get('/', async (_req, res, next) => {
  try {
    const data = await listRecipes({}, { includeUnpublished: true });
    const products = await listAllProducts();
    res.json({
      data,
      meta: {
        categories: RECIPE_CATEGORIES,
        mealTypes: MEAL_TYPES,
        difficulties: DIFFICULTIES,
        seasons: SEASONS,
        units: INGREDIENT_UNITS
      },
      products: products.map(p => ({ id: p.id, name: p.name, image: p.image, saleType: p.saleType, unit: p.unit, price: p.price }))
    });
  } catch (error) {
    next(error);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const body = await sanitizeRecipeBody(req.body ?? {});
    const recipe = await createRecipe({ ...body, createdBy: req.admin?.name || '', updatedBy: req.admin?.name || '' });
    res.status(201).json({ data: recipe });
  } catch (error) {
    next(error);
  }
});

router.patch('/:slug', async (req, res, next) => {
  try {
    const existing = await getRecipe(req.params.slug, { includeUnpublished: true });
    if (!existing) return res.status(404).json({ error: 'Recipe not found' });
    const body = await sanitizeRecipeBody(req.body ?? {}, { partial: true });
    delete body.slug;
    const recipe = await updateRecipe(req.params.slug, { ...body, updatedBy: req.admin?.name || '' });
    res.json({ data: recipe });
  } catch (error) {
    next(error);
  }
});

router.delete('/:slug', async (req, res, next) => {
  try {
    const removed = await deleteRecipe(req.params.slug);
    if (!removed) return res.status(404).json({ error: 'Recipe not found' });
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});

export default router;
