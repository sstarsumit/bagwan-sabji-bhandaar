import mongoose from 'mongoose';

export const RECIPE_CATEGORIES = [
  { id: 'winter-specials', label: 'Winter Specials' },
  { id: 'quick-recipes', label: 'Quick Recipes' },
  { id: 'breakfast', label: 'Breakfast' },
  { id: 'lunch-dinner', label: 'Lunch and Dinner' },
  { id: 'healthy-meals', label: 'Healthy Meals' },
  { id: 'traditional-indian', label: 'Traditional Indian Recipes' }
];

export const MEAL_TYPES = ['breakfast', 'lunch', 'dinner', 'snack', 'dessert'];
export const DIFFICULTIES = ['easy', 'medium', 'hard'];
export const SEASONS = ['winter', 'summer', 'monsoon', 'spring'];
export const INGREDIENT_UNITS = ['g', 'kg', 'piece', 'bunch', 'ml', 'tbsp', 'tsp', 'cup', 'pinch'];

const ingredientSchema = new mongoose.Schema(
  {
    productId: { type: String, default: '' },
    name: { type: String, required: true },
    quantity: { type: Number, required: true, min: 0 },
    unit: { type: String, default: 'g' },
    note: { type: String, default: '' }
  },
  { _id: false }
);

const nutritionSchema = new mongoose.Schema(
  {
    calories: { type: Number, default: null },
    protein: { type: Number, default: null },
    carbs: { type: Number, default: null },
    fat: { type: Number, default: null },
    fiber: { type: Number, default: null },
    verified: { type: Boolean, default: false }
  },
  { _id: false }
);

const recipeSchema = new mongoose.Schema(
  {
    slug: { type: String, required: true, unique: true, index: true },
    title: { type: String, required: true },
    description: { type: String, default: '' },
    image: { type: String, default: '' },
    mealType: { type: String, default: 'lunch' },
    categories: { type: [String], default: [] },
    seasons: { type: [String], default: [] },
    difficulty: { type: String, default: 'easy' },
    prepMinutes: { type: Number, default: 0, min: 0 },
    cookMinutes: { type: Number, default: 0, min: 0 },
    servings: { type: Number, default: 2, min: 1 },
    ingredients: { type: [ingredientSchema], default: [] },
    steps: { type: [String], default: [] },
    nutrition: { type: nutritionSchema, default: () => ({}) },
    relatedProductIds: { type: [String], default: [] },
    published: { type: Boolean, default: false },
    createdBy: { type: String, default: '' },
    updatedBy: { type: String, default: '' }
  },
  { timestamps: true }
);

export const Recipe = mongoose.models.Recipe || mongoose.model('Recipe', recipeSchema);
