/**
 * Canonical product catalog.
 * This is the single seed source for MongoDB (`npm run seed`) and the
 * in-memory fallback store used when MongoDB is not reachable.
 *
 * Quantity configuration is per product:
 *   presets  -> quick buttons. weight = grams, piece = count
 *   minQty   -> minimum order quantity (grams or pieces)
 *   stepQty  -> +/- control increment (grams or pieces)
 *   maxQty   -> optional per-order cap (grams or pieces)
 *   stockKg  -> weight products, kilograms
 *   stockQty -> piece products, pieces
 *   price    -> per kg (weight) or per piece / bunch (piece)
 */

const produceImage = id => `/produce/${id}.jpg`;

export const CATEGORIES = [
  { id: 'root', name: 'Root Vegetables', emoji: '🥕', image: produceImage('carrot') },
  { id: 'leafy', name: 'Leafy & Brassica', emoji: '🥬', image: produceImage('cauliflower') },
  { id: 'nightshades', name: 'Nightshades', emoji: '🍆', image: produceImage('brinjal') },
  { id: 'salad', name: 'Salad Greens', emoji: '🥗', image: produceImage('tomato') },
  { id: 'aromatics', name: 'Aromatics', emoji: '🌶️', image: produceImage('chilli') },
  { id: 'gourds', name: 'Gourds & Pumpkin', emoji: '🎃', image: produceImage('pumpkin') },
  { id: 'fruits', name: 'Fruits', emoji: '🍎', image: produceImage('apple') }
];

const weightDefaults = {
  saleType: 'weight',
  unit: 'kg',
  presets: [250, 500, 750, 1000],
  minQty: 250,
  stepQty: 250,
  maxQty: null,
  lowStockThreshold: 2000
};

const pieceDefaults = {
  saleType: 'piece',
  unit: 'piece',
  presets: [1, 2, 3, 5],
  minQty: 1,
  stepQty: 1,
  maxQty: null,
  lowStockThreshold: 5
};

/** Health benefits and nutrition per 100 g of edible portion. */
const HEALTH = {
  tomato: {
    benefits: ['Vitamin C supports immunity and skin', 'Lycopene protects the heart', 'Fibre and water help digestion'],
    nutrition: { serving: '100 g', calories: '18 kcal', protein: '0.9 g', carbs: '3.9 g', fibre: '1.2 g', fat: '0.2 g', vitamins: 'Vitamin C, Vitamin A, Vitamin K', minerals: 'Potassium, Folate', omega: 'Low; no omega-3' }
  },
  potato: {
    benefits: ['Vitamin B6 supports energy and nerves', 'Potassium helps blood pressure', 'Fibre keeps you full for longer'],
    nutrition: { serving: '100 g', calories: '77 kcal', protein: '2.0 g', carbs: '17.5 g', fibre: '2.2 g', fat: '0.1 g', vitamins: 'Vitamin C, Vitamin B6', minerals: 'Potassium, Iron', omega: 'Low; no omega-3' }
  },
  onion: {
    benefits: ['Vitamin C supports immunity', 'Quercetin is a heart-friendly antioxidant', 'Fibre supports digestion'],
    nutrition: { serving: '100 g', calories: '40 kcal', protein: '1.1 g', carbs: '9.3 g', fibre: '1.7 g', fat: '0.1 g', vitamins: 'Vitamin C, Folate', minerals: 'Potassium, Sulphur', omega: 'Low; no omega-3' }
  },
  carrot: {
    benefits: ['Vitamin A supports eyes and skin', 'Fibre (pectin) supports gut health', 'Antioxidants protect cells'],
    nutrition: { serving: '100 g', calories: '41 kcal', protein: '0.9 g', carbs: '9.6 g', fibre: '2.8 g', fat: '0.2 g', vitamins: 'Vitamin A (beta-carotene), Vitamin K, Vitamin C', minerals: 'Potassium, Calcium', omega: 'Low; no omega-3' }
  },
  capsicum: {
    benefits: ['High vitamin C supports immunity', 'Vitamin B6 supports energy', 'Fibre supports digestion'],
    nutrition: { serving: '100 g', calories: '31 kcal', protein: '1.0 g', carbs: '6.0 g', fibre: '2.1 g', fat: '0.3 g', vitamins: 'Vitamin C, Vitamin A, Vitamin B6', minerals: 'Potassium, Folate', omega: 'Low; no omega-3' }
  },
  cauliflower: {
    benefits: ['Vitamin C and K support immunity and bones', 'Folate is good for pregnancy', 'Low calorie and high fibre'],
    nutrition: { serving: '100 g', calories: '25 kcal', protein: '1.9 g', carbs: '5.0 g', fibre: '2.0 g', fat: '0.3 g', vitamins: 'Vitamin C, Vitamin K, Folate', minerals: 'Potassium, Calcium', omega: 'Low; no omega-3' }
  },
  spinach: {
    benefits: ['Iron and folate help make blood', 'Vitamin K supports strong bones', 'Omega-3 (ALA) supports heart and brain'],
    nutrition: { serving: '100 g', calories: '23 kcal', protein: '2.9 g', carbs: '3.6 g', fibre: '2.2 g', fat: '0.4 g', vitamins: 'Vitamin A, Vitamin K, Vitamin C, Folate', minerals: 'Iron, Calcium, Magnesium', omega: 'Omega-3 (ALA): 0.14 g' }
  },
  cabbage: {
    benefits: ['Vitamin C and K support immunity and bones', 'Fibre supports gut health', 'Low calorie and filling'],
    nutrition: { serving: '100 g', calories: '25 kcal', protein: '1.3 g', carbs: '5.8 g', fibre: '2.5 g', fat: '0.1 g', vitamins: 'Vitamin C, Vitamin K, Folate', minerals: 'Potassium, Calcium', omega: 'Low; no omega-3' }
  },
  brinjal: {
    benefits: ['Fibre helps digestion and cholesterol', 'Nasunin in the purple skin is an antioxidant', 'Low calorie for everyday meals'],
    nutrition: { serving: '100 g', calories: '25 kcal', protein: '1.0 g', carbs: '5.9 g', fibre: '3.0 g', fat: '0.2 g', vitamins: 'Vitamin C, Vitamin B6, Folate', minerals: 'Potassium, Magnesium', omega: 'Low; no omega-3' }
  },
  pumpkin: {
    benefits: ['Vitamin A supports eyes and immunity', 'Potassium helps blood pressure', 'Low calorie and easy to digest'],
    nutrition: { serving: '100 g', calories: '26 kcal', protein: '1.0 g', carbs: '6.5 g', fibre: '0.5 g', fat: '0.1 g', vitamins: 'Vitamin A (beta-carotene), Vitamin C', minerals: 'Potassium, Iron', omega: 'Low; no omega-3' }
  },
  gourd: {
    benefits: ['High water content keeps you cool', 'Fibre and potassium support digestion', 'Very low calorie and light'],
    nutrition: { serving: '100 g', calories: '14 kcal', protein: '0.6 g', carbs: '3.4 g', fibre: '1.2 g', fat: '0.1 g', vitamins: 'Vitamin C, B vitamins', minerals: 'Potassium, Calcium', omega: 'Low; no omega-3' }
  },
  lemon: {
    benefits: ['Vitamin C boosts immunity', 'Citric acid helps the body absorb iron', 'Fibre in the peel helps digestion'],
    nutrition: { serving: '100 g', calories: '29 kcal', protein: '1.1 g', carbs: '9.3 g', fibre: '2.8 g', fat: '0.3 g', vitamins: 'Vitamin C, Folate', minerals: 'Potassium, Calcium', omega: 'Low; no omega-3' }
  },
  chilli: {
    benefits: ['Very high vitamin C for immunity', 'Capsaicin gives a metabolism boost', 'Vitamin A supports eyes'],
    nutrition: { serving: '100 g', calories: '40 kcal', protein: '1.9 g', carbs: '8.8 g', fibre: '1.5 g', fat: '0.4 g', vitamins: 'Vitamin C, Vitamin A, Vitamin B6', minerals: 'Potassium, Iron', omega: 'Low; no omega-3' }
  },
  ginger: {
    benefits: ['Gingerol helps digestion and nausea', 'Anti-inflammatory support for joints', 'Warms the throat and eases colds'],
    nutrition: { serving: '100 g', calories: '80 kcal', protein: '1.8 g', carbs: '17.8 g', fibre: '2.0 g', fat: '0.8 g', vitamins: 'Vitamin B6, Vitamin C', minerals: 'Potassium, Magnesium', omega: 'Low; no omega-3' }
  },
  garlic: {
    benefits: ['Allicin supports heart health and immunity', 'May help lower blood pressure', 'Natural antibacterial and antifungal'],
    nutrition: { serving: '100 g', calories: '149 kcal', protein: '6.4 g', carbs: '33.1 g', fibre: '2.1 g', fat: '0.5 g', vitamins: 'Vitamin C, Vitamin B6', minerals: 'Manganese, Selenium', omega: 'Low; no omega-3' }
  },
  apple: {
    benefits: ['Fibre (pectin) supports gut health', 'Vitamin C and antioxidants support immunity', 'Quercetin protects heart health'],
    nutrition: { serving: '100 g', calories: '52 kcal', protein: '0.3 g', carbs: '13.8 g', fibre: '2.4 g', fat: '0.2 g', vitamins: 'Vitamin C, Vitamin K', minerals: 'Potassium, Calcium', omega: 'Low; no omega-3' }
  },
  banana: {
    benefits: ['Potassium helps blood pressure and cramps', 'Quick natural energy for workouts', 'Vitamin B6 supports brain and nerves'],
    nutrition: { serving: '100 g', calories: '89 kcal', protein: '1.1 g', carbs: '22.8 g', fibre: '2.6 g', fat: '0.3 g', vitamins: 'Vitamin B6, Vitamin C', minerals: 'Potassium, Magnesium', omega: 'Low; no omega-3' }
  },
  mango: {
    benefits: ['Vitamin A supports eyes and skin', 'Vitamin C supports immunity', 'Fibre and enzymes aid digestion'],
    nutrition: { serving: '100 g', calories: '60 kcal', protein: '0.8 g', carbs: '15.0 g', fibre: '1.6 g', fat: '0.4 g', vitamins: 'Vitamin A, Vitamin C, Folate', minerals: 'Potassium, Copper', omega: 'Low; no omega-3' }
  },
  grapes: {
    benefits: ['Resveratrol is a heart-friendly antioxidant', 'Vitamin K supports bones', 'Natural sugars give quick energy'],
    nutrition: { serving: '100 g', calories: '69 kcal', protein: '0.7 g', carbs: '18.1 g', fibre: '0.9 g', fat: '0.2 g', vitamins: 'Vitamin C, Vitamin K', minerals: 'Potassium, Copper', omega: 'Low; no omega-3' }
  }
};

const v = (id, name, emoji, color, price, category, weightKg, extra = {}) => ({
  id,
  name,
  emoji,
  image: produceImage(id),
  color,
  price,
  costPrice: Math.round(price * 0.78),
  category,
  weightKg,
  origin: 'Local farm',
  freshness: 'Picked today',
  tagline: '',
  description: '',
  nutrition: HEALTH[id]?.nutrition ?? null,
  benefits: HEALTH[id]?.benefits ?? [],
  inStock: true,
  enabled: true,
  seasonal: false,
  popular: false,
  freshlyArrived: false,
  rating: 4.7,
  reviews: 120,
  stockKg: 0,
  stockQty: 0,
  ...weightDefaults,
  ...extra
});

const w = (id, name, emoji, color, price, category, weightKg, extra = {}) =>
  v(id, name, emoji, color, price, category, weightKg, { ...extra, saleType: 'weight' });

const pc = (id, name, emoji, color, price, category, weightKg, extra = {}) =>
  v(id, name, emoji, color, price, category, weightKg, {
    ...pieceDefaults,
    stockKg: 0,
    ...extra,
    saleType: 'piece'
  });

export const VEGETABLES = [
  w('tomato', 'Tomato', '🍅', '#EF4444', 18, 'Salad Greens', 0.5, {
    popular: true, freshlyArrived: true, rating: 4.8, reviews: 412, stockKg: 55,
    tagline: 'Vine-ripened, deep red', description: 'Firm, deep-red tomatoes picked this morning.'
  }),
  w('potato', 'Potato', '🥔', '#E7C87A', 12, 'Root Vegetables', 1, {
    popular: true, rating: 4.6, reviews: 289, stockKg: 90,
    presets: [500, 1000, 1500, 2000], minQty: 500, stepQty: 250,
    tagline: 'Earth-sweet, all-purpose', description: 'Clean, all-purpose potatoes for everyday cooking.'
  }),
  w('onion', 'Onion', '🧅', '#DDA96B', 14, 'Aromatics', 0.6, {
    popular: true, rating: 4.5, reviews: 233, stockKg: 78,
    tagline: 'Punchy and crisp', description: 'Crisp red-onion style bulbs with a strong aroma.'
  }),
  w('carrot', 'Carrot', '🥕', '#F4A340', 16, 'Root Vegetables', 0.5, {
    popular: true, freshlyArrived: true, rating: 4.9, reviews: 501, stockKg: 64,
    tagline: 'Snap-fresh, honeyed', description: 'Sweet, tender carrots with bright colour.'
  }),
  pc('capsicum', 'Capsicum', '🫑', '#56A64B', 22, 'Salad Greens', 0.4, {
    rating: 4.7, reviews: 173, stockQty: 32,
    tagline: 'Glossy and crunchy', description: 'Thick-walled green capsicum, sold per piece.'
  }),
  pc('cauliflower', 'Cauliflower', '🥦', '#CDF7DC', 35, 'Leafy & Brassica', 1, {
    seasonal: true, rating: 4.6, reviews: 141, stockQty: 26,
    tagline: 'Snow-white florets', description: 'Tight, white heads sold per piece.'
  }),
  pc('spinach', 'Spinach', '🥬', '#3F8145', 20, 'Leafy & Brassica', 0.3, {
    popular: true, freshlyArrived: true, rating: 4.9, reviews: 388, freshness: 'Harvested today', stockQty: 30,
    unit: 'bunch', tagline: 'Iron-rich baby leaves', description: 'Fresh palak bunches, tied this morning.'
  }),
  pc('cabbage', 'Cabbage', '🥬', '#AEF5C8', 28, 'Leafy & Brassica', 1.5, {
    seasonal: true, rating: 4.4, reviews: 96, stockQty: 41,
    tagline: 'Tight, sweet head', description: 'Heavy, sweet cabbage heads sold per piece.'
  }),
  w('brinjal', 'Brinjal', '🍆', '#7C4DBE', 26, 'Nightshades', 0.5, {
    rating: 4.5, reviews: 118, stockKg: 19,
    tagline: 'Silky, seed-light', description: 'Small, seed-light brinjals for bharta and curries.'
  }),
  w('pumpkin', 'Pumpkin', '🎃', '#F4A340', 15, 'Gourds & Pumpkin', 1.5, {
    seasonal: true, rating: 4.6, reviews: 132, stockKg: 34,
    presets: [250, 500, 1000], minQty: 250, stepQty: 250,
    tagline: 'Caramel-sweet flesh', description: 'Ripe, orange-fleshed pumpkin cut fresh to order.'
  }),
  pc('gourd', 'Bottle Gourd', '🌱', '#A9D56B', 28, 'Gourds & Pumpkin', 0.8, {
    seasonal: true, rating: 4.3, reviews: 74, stockQty: 17,
    tagline: 'Cooling and tender', description: 'Young lauki sold per piece.'
  }),
  pc('lemon', 'Lemon', '🍋', '#FCD34D', 5, 'Citrus', 0.5, {
    rating: 4.8, reviews: 264, stockQty: 60,
    tagline: 'Bright, thin-skinned', description: 'Juicy, thin-skinned lemons sold per piece.'
  }),
  w('chilli', 'Green Chilli', '🌶️', '#16A34A', 48, 'Aromatics', 0.1, {
    rating: 4.7, reviews: 188, stockKg: 9,
    presets: [50, 100, 250, 500], minQty: 50, stepQty: 50, lowStockThreshold: 2000,
    tagline: 'Fiery and fresh', description: 'Fresh, fiery green chillies. Sold from 50 g.'
  }),
  w('ginger', 'Ginger', '🫚', '#C2721A', 98, 'Aromatics', 0.1, {
    rating: 4.8, reviews: 202, stockKg: 7,
    presets: [100, 250, 500, 1000], minQty: 100, stepQty: 100, lowStockThreshold: 1500,
    tagline: 'Warm, fibrous root', description: 'Fibrous, aromatic adrak. Sold from 100 g.'
  }),
  pc('garlic', 'Garlic', '🧄', '#F4E2B6', 10, 'Aromatics', 0.2, {
    rating: 4.7, reviews: 156, stockQty: 80,
    tagline: 'Pungent, tight bulbs', description: 'Tight, pungent garlic bulbs sold per piece.'
  }),
  pc('apple', 'Apple', '🍎', '#DC2626', 30, 'Fruits', 1, {
    popular: true, freshlyArrived: true, rating: 4.8, reviews: 311, stockQty: 35,
    tagline: 'Crisp, sweet Himachal', description: 'Crisp, sweet apples sold per piece.'
  }),
  pc('banana', 'Banana', '🍌', '#FACC15', 10, 'Fruits', 1, {
    popular: true, rating: 4.6, reviews: 274, stockQty: 48,
    tagline: 'Ripe, ready to eat', description: 'Ripe bananas sold per piece.'
  }),
  pc('mango', 'Mango', '🥭', '#F59E0B', 60, 'Fruits', 1, {
    seasonal: true, rating: 4.9, reviews: 402, stockQty: 24,
    tagline: 'Alphonso, honey-sweet', description: 'Honey-sweet Alphonso mangoes sold per piece.'
  }),
  w('grapes', 'Grapes', '🍇', '#7C3AED', 120, 'Fruits', 0.5, {
    freshlyArrived: true, rating: 4.7, reviews: 168, stockKg: 18,
    tagline: 'Seedless, juice-filled', description: 'Seedless black grapes, sweet and juicy.'
  })
];

export const BEST_SELLING = ['tomato', 'potato', 'onion', 'carrot', 'spinach', 'brinjal'];

export const SEASONAL = ['cauliflower', 'gourd', 'pumpkin', 'cabbage'];

export const BASKETS = [
  {
    id: 'family-small',
    name: 'Small Family Basket',
    emoji: '🥦',
    image: '/produce/basket.jpg',
    description: 'For 2–3 people · 5 kg mixed vegetables',
    price: 340,
    size: 'small',
    popular: false
  },
  {
    id: 'family-weekly',
    name: 'Weekly Family Basket',
    emoji: '🥬',
    image: '/produce/basket.jpg',
    description: 'For 4–6 people · 12 kg mixed vegetables',
    price: 680,
    size: 'medium',
    popular: true
  },
  {
    id: 'family-large',
    name: 'Large Family Basket',
    emoji: '🥕',
    image: '/produce/basket.jpg',
    description: 'For 6+ people · 20 kg mixed vegetables',
    price: 1120,
    size: 'large',
    popular: false
  }
];
