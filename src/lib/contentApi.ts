import type { Product } from '../data/veggies';

const BASE = import.meta.env.VITE_API_URL ?? '/api';

async function request<T>(path: string): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(`${BASE}${path}`, { signal: controller.signal });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error((body as { error?: string }).error ?? `Request failed (${res.status})`);
    return body as T;
  } finally {
    clearTimeout(timer);
  }
}

export type Season = 'winter' | 'summer' | 'monsoon' | 'spring';
export const SEASONS: Season[] = ['winter', 'summer', 'monsoon', 'spring'];

export interface RecipeProductSnapshot {
  id: string;
  name: string;
  image: string;
  emoji: string;
  price: number;
  unit: string;
  saleType: 'weight' | 'piece';
  presets: number[];
  minQty: number;
  stepQty: number;
  maxQty: number | null;
  enabled: boolean;
  inStock: boolean;
  availableUnits: number;
  available: boolean;
}

export interface RecipeIngredient {
  productId: string;
  name: string;
  quantity: number;
  unit: string;
  note?: string;
  product?: RecipeProductSnapshot | null;
}

export interface RecipeNutrition {
  calories: number | null;
  protein: number | null;
  carbs: number | null;
  fat: number | null;
  fiber: number | null;
  verified: boolean;
}

export interface Recipe {
  slug: string;
  title: string;
  description: string;
  image: string;
  mealType: string;
  categories: string[];
  seasons: string[];
  difficulty: string;
  prepMinutes: number;
  cookMinutes: number;
  servings: number;
  ingredients: RecipeIngredient[];
  steps: string[];
  nutrition: RecipeNutrition | null;
  relatedProductIds: string[];
  relatedProducts?: RecipeProductSnapshot[];
  published: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface SeasonalCollectionData {
  season: Season;
  title: string;
  headline: string;
  description: string;
  bannerImage: string;
  productIds: string[];
  animationEnabled: boolean;
  discountPercent: number;
  autoSchedule: boolean;
  startDate: string | null;
  endDate: string | null;
  active: boolean;
  published: boolean;
  products?: Product[];
}

export interface RecipeMeta {
  categories: { id: string; label: string }[];
  mealTypes: string[];
  difficulties: string[];
  seasons: string[];
  units: string[];
}

export const fetchActiveSeasonal = () =>
  request<{ data: SeasonalCollectionData | null }>('/seasonal/active').then(r => r.data);

export const fetchSeasonalCollections = () =>
  request<{ data: SeasonalCollectionData[] }>('/seasonal').then(r => r.data);

export const fetchRecipes = (params: { q?: string; mealType?: string; difficulty?: string; category?: string; season?: string; productId?: string } = {}) => {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value) query.set(key, value);
  });
  const qs = query.toString();
  return request<{ data: Recipe[]; count: number }>(`/recipes${qs ? `?${qs}` : ''}`).then(r => r.data);
};

export const fetchRecipe = (slug: string) =>
  request<{ data: Recipe }>(`/recipes/${encodeURIComponent(slug)}`).then(r => r.data);

export const fetchRecipesForProduct = (productId: string) =>
  request<{ data: Recipe[]; count: number }>(`/recipes/for-product/${encodeURIComponent(productId)}`).then(r => r.data);

export const RECIPE_CATEGORY_LABELS: Record<string, string> = {
  'winter-specials': 'Winter Specials',
  'quick-recipes': 'Quick Recipes',
  breakfast: 'Breakfast',
  'lunch-dinner': 'Lunch and Dinner',
  'healthy-meals': 'Healthy Meals',
  'traditional-indian': 'Traditional Indian Recipes'
};

export const DIFFICULTY_LABELS: Record<string, string> = {
  easy: 'Easy',
  medium: 'Medium',
  hard: 'Hard'
};

export const MEAL_LABELS: Record<string, string> = {
  breakfast: 'Breakfast',
  lunch: 'Lunch',
  dinner: 'Dinner',
  snack: 'Snack',
  dessert: 'Dessert'
};
