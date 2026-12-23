import { Router } from 'express';
import { listRecipes, getRecipe } from '../repositories/recipeRepo.js';
import { getVegetable } from '../repositories/productRepo.js';
import { availableUnits, normalizeProduct } from '../lib/quantity.js';
import {
  RECIPE_CATEGORIES,
  MEAL_TYPES,
  DIFFICULTIES,
  SEASONS,
  INGREDIENT_UNITS
} from '../models/Recipe.js';

const router = Router();

/** Live product snapshot for a recipe ingredient. Never fakes availability or price. */
async function productSnapshot(productId) {
  if (!productId) return null;
  const raw = await getVegetable(productId, { includeDisabled: true });
  if (!raw) return null;
  const product = normalizeProduct(raw);
  const units = availableUnits(product);
  const available = product.enabled !== false && product.inStock !== false && units > 0;
  return {
    id: product.id,
    name: product.name,
    image: product.image || `/produce/${product.id}.jpg`,
    emoji: product.emoji || '🥕',
    price: product.price,
    unit: product.unit,
    saleType: product.saleType,
    presets: product.presets,
    minQty: product.minQty,
    stepQty: product.stepQty,
    maxQty: product.maxQty,
    enabled: product.enabled !== false,
    inStock: product.inStock !== false,
    availableUnits: units,
    available
  };
}

async function withProducts(recipe) {
  const ingredients = await Promise.all(
    recipe.ingredients.map(async item => ({
      ...item,
      product: await productSnapshot(item.productId)
    }))
  );
  const relatedProducts = (
    await Promise.all(recipe.relatedProductIds.map(id => productSnapshot(id)))
  ).filter(Boolean);
  return { ...recipe, ingredients, relatedProducts };
}

/** GET /api/recipes?q=&mealType=&difficulty=&category=&season=&productId= */
router.get('/', async (req, res, next) => {
  try {
    const { q, mealType, difficulty, category, season, productId } = req.query;
    const data = await listRecipes({ q, mealType, difficulty, category, season, productId });
    res.json({ data, count: data.length });
  } catch (error) {
    next(error);
  }
});

/** Static filter options for the Recipes page and admin forms. */
router.get('/meta', (_req, res) => {
  res.json({
    data: {
      categories: RECIPE_CATEGORIES,
      mealTypes: MEAL_TYPES,
      difficulties: DIFFICULTIES,
      seasons: SEASONS,
      units: INGREDIENT_UNITS
    }
  });
});

/** Recipes for a product detail page: "What Can You Make?" */
router.get('/for-product/:productId', async (req, res, next) => {
  try {
    const data = await listRecipes({ productId: req.params.productId });
    res.json({ data, count: data.length });
  } catch (error) {
    next(error);
  }
});

/** GET /api/recipes/:slug — complete recipe with live product data for ingredients. */
router.get('/:slug', async (req, res, next) => {
  try {
    const recipe = await getRecipe(req.params.slug);
    if (!recipe) return res.status(404).json({ error: 'Recipe not found' });
    res.json({ data: await withProducts(recipe) });
  } catch (error) {
    next(error);
  }
});

export { withProducts };
export default router;
