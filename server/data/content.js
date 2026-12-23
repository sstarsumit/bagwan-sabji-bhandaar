/** Default seasonal collections and recipes. Products are referenced by their catalog id. */

const seasonal = (season, extra) => ({
  season,
  title: '',
  headline: '',
  description: '',
  bannerImage: `/produce/${season === 'winter' ? 'pumpkin' : season === 'summer' ? 'mango' : season === 'monsoon' ? 'gourd' : 'carrot'}.jpg`,
  productIds: [],
  animationEnabled: true,
  discountPercent: 0,
  autoSchedule: false,
  startDate: null,
  endDate: null,
  active: false,
  published: true,
  ...extra
});

export const SEASONAL_COLLECTIONS = [
  seasonal('winter', {
    title: "Winter's Fresh Picks",
    headline: 'Warm bowls, sweet carrots and crisp greens',
    description:
      'The coldest weeks bring the sweetest roots and the freshest greens. Handpicked every morning — perfect for halwa, soups and heart-warming sabzis.',
    bannerImage: '/produce/carrot.jpg',
    productIds: ['carrot', 'cauliflower', 'spinach', 'pumpkin', 'ginger', 'tomato'],
    discountPercent: 10,
    active: true
  }),
  seasonal('summer', {
    title: "Summer's Fresh Picks",
    headline: 'Cool, juicy and sun-ripened',
    description:
      'Beat the heat with cooling gourds, honey-sweet mangoes and bright lemons. Picked early so they reach your kitchen fresh.',
    bannerImage: '/produce/mango.jpg',
    productIds: ['mango', 'lemon', 'gourd', 'banana', 'apple', 'tomato'],
    discountPercent: 0
  }),
  seasonal('monsoon', {
    title: "Monsoon's Fresh Picks",
    headline: 'Fresh greens for rainy-day pakoras and sabzis',
    description:
      'Hot chai, crispy pakoras and light sabzis. Stock up on fresh greens that love the rain as much as you do.',
    bannerImage: '/produce/cabbage.jpg',
    productIds: ['gourd', 'pumpkin', 'tomato', 'spinach', 'ginger', 'lemon'],
    discountPercent: 0
  }),
  seasonal('spring', {
    title: "Spring's Fresh Picks",
    headline: 'Light, colourful and garden-fresh',
    description:
      'A gentle start to the season — tender carrots, leafy greens and crisp salad vegetables straight from the morning market.',
    bannerImage: '/produce/spinach.jpg',
    productIds: ['carrot', 'tomato', 'spinach', 'cabbage', 'lemon', 'apple'],
    discountPercent: 0
  })
];

const milk = { name: 'Milk', quantity: 250, unit: 'ml', note: 'Available at your local dairy' };
const salt = { name: 'Salt', quantity: 1, unit: 'pinch', note: 'From your kitchen' };
const oil = { name: 'Cooking oil', quantity: 2, unit: 'tbsp', note: 'From your kitchen' };
const spices = { name: 'Turmeric, cumin and coriander powder', quantity: 1, unit: 'tsp', note: 'From your kitchen' };

export const DEFAULT_RECIPES = [
  {
    slug: 'gajar-ka-halwa',
    title: 'Gajar Ka Halwa',
    description: 'Slow-cooked carrot halwa with milk and ghee — the classic winter treat, best served warm in small bowls.',
    image: '/produce/carrot.jpg',
    mealType: 'dessert',
    categories: ['winter-specials', 'traditional-indian'],
    seasons: ['winter'],
    difficulty: 'medium',
    prepMinutes: 15,
    cookMinutes: 40,
    servings: 4,
    ingredients: [
      { productId: 'carrot', name: 'Carrot', quantity: 500, unit: 'g', note: 'Grated' },
      { ...milk, productId: '' },
      { productId: 'ginger', name: 'Ginger', quantity: 50, unit: 'g', note: 'Optional, finely grated' },
      salt,
      { name: 'Sugar', quantity: 4, unit: 'tbsp', productId: '', note: 'Adjust to taste' },
      { name: 'Ghee', quantity: 3, unit: 'tbsp', productId: '', note: 'From your kitchen' }
    ],
    steps: [
      'Wash, peel and grate the carrots. Keep the ginger grated and ready.',
      'Heat ghee in a heavy pan and fry the grated carrots for 5–7 minutes until the raw smell goes away.',
      'Add milk and cook on low flame, stirring now and then, for 20–25 minutes until the carrots soften.',
      'Add sugar and grated ginger. Keep stirring until the mixture thickens and leaves the sides of the pan.',
      'Serve hot with a few chopped nuts if you like.'
    ],
    nutrition: { calories: 220, protein: 3, carbs: 34, fat: 8, fiber: 4, verified: false },
    relatedProductIds: ['carrot', 'ginger'],
    published: true
  },
  {
    slug: 'aloo-gobi-masala',
    title: 'Aloo Gobi Masala',
    description: 'Dry, homestyle potato and cauliflower sabzi with tomato, onion and a warm spice kick.',
    image: '/produce/cauliflower.jpg',
    mealType: 'lunch',
    categories: ['winter-specials', 'lunch-dinner', 'traditional-indian'],
    seasons: ['winter'],
    difficulty: 'easy',
    prepMinutes: 10,
    cookMinutes: 20,
    servings: 4,
    ingredients: [
      { productId: 'potato', name: 'Potato', quantity: 500, unit: 'g', note: 'Cut into cubes' },
      { productId: 'cauliflower', name: 'Cauliflower', quantity: 1, unit: 'piece', note: 'Cut into florets' },
      { productId: 'onion', name: 'Onion', quantity: 250, unit: 'g', note: 'Finely chopped' },
      { productId: 'tomato', name: 'Tomato', quantity: 250, unit: 'g', note: 'Chopped' },
      { productId: 'ginger', name: 'Ginger', quantity: 50, unit: 'g', note: 'Grated' },
      { productId: 'chilli', name: 'Green Chilli', quantity: 50, unit: 'g', note: 'Slit' },
      { ...oil, productId: '' },
      { ...spices, productId: '' },
      { ...salt, productId: '' }
    ],
    steps: [
      'Heat oil in a kadhai. Add cumin seeds, then the chopped onion and fry until golden.',
      'Add ginger and green chilli. Add chopped tomatoes and cook until the oil separates.',
      'Add turmeric, coriander powder and salt. Mix in the potato cubes and cauliflower florets.',
      'Cover and cook on low flame for 15–18 minutes, stirring gently in between. Sprinkle a little water if needed.',
      'Cook uncovered for the last 2 minutes. Serve hot with roti or dal.'
    ],
    nutrition: { calories: 160, protein: 4, carbs: 24, fat: 6, fiber: 5, verified: false },
    relatedProductIds: ['potato', 'cauliflower', 'tomato'],
    published: true
  },
  {
    slug: 'palak-paneer',
    title: 'Palak Paneer',
    description: 'Silky spinach gravy with soft paneer cubes. Mild, creamy and full of iron.',
    image: '/produce/spinach.jpg',
    mealType: 'dinner',
    categories: ['healthy-meals', 'lunch-dinner', 'traditional-indian'],
    seasons: ['winter', 'spring'],
    difficulty: 'medium',
    prepMinutes: 15,
    cookMinutes: 20,
    servings: 3,
    ingredients: [
      { productId: 'spinach', name: 'Spinach', quantity: 2, unit: 'bunch', note: 'Washed well' },
      { productId: 'onion', name: 'Onion', quantity: 250, unit: 'g', note: 'Chopped' },
      { productId: 'tomato', name: 'Tomato', quantity: 250, unit: 'g', note: 'Chopped' },
      { productId: 'ginger', name: 'Ginger', quantity: 50, unit: 'g', note: 'Thin slices' },
      { productId: 'garlic', name: 'Garlic', quantity: 3, unit: 'piece', note: 'Chopped' },
      { productId: 'chilli', name: 'Green Chilli', quantity: 50, unit: 'g', note: 'To taste' },
      { name: 'Paneer', quantity: 200, unit: 'g', productId: '', note: 'Cubed' },
      { ...oil, productId: '' },
      { ...spices, productId: '' },
      { ...salt, productId: '' }
    ],
    steps: [
      'Blanch the spinach leaves in hot water for 2 minutes, then transfer to cold water and blend to a smooth purée.',
      'Heat oil, fry garlic and ginger, then add onion and cook until soft.',
      'Add tomatoes, green chilli and spices. Cook until the mixture is thick and glossy.',
      'Pour in the spinach purée and cook for 5 minutes on low flame. Add salt.',
      'Add paneer cubes and simmer for 3–4 minutes. Serve hot.'
    ],
    nutrition: { calories: 210, protein: 12, carbs: 14, fat: 11, fiber: 4, verified: false },
    relatedProductIds: ['spinach', 'onion', 'tomato', 'ginger'],
    published: true
  },
  {
    slug: 'tamatar-chutney',
    title: 'Quick Tomato Chutney',
    description: 'A tangy 10-minute tomato chutney that goes with idli, dosa, paratha or plain roti.',
    image: '/produce/tomato.jpg',
    mealType: 'snack',
    categories: ['quick-recipes', 'healthy-meals', 'breakfast'],
    seasons: ['winter', 'summer', 'monsoon', 'spring'],
    difficulty: 'easy',
    prepMinutes: 5,
    cookMinutes: 10,
    servings: 4,
    ingredients: [
      { productId: 'tomato', name: 'Tomato', quantity: 500, unit: 'g', note: 'Roughly chopped' },
      { productId: 'onion', name: 'Onion', quantity: 100, unit: 'g', note: 'Chopped' },
      { productId: 'chilli', name: 'Green Chilli', quantity: 25, unit: 'g', note: 'To taste' },
      { productId: 'garlic', name: 'Garlic', quantity: 2, unit: 'piece', note: 'Optional' },
      { ...salt, productId: '' },
      { ...oil, productId: '' }
    ],
    steps: [
      'Heat 1 tsp oil. Add onion, garlic and green chilli. Fry for 2 minutes.',
      'Add chopped tomatoes and salt. Cook covered for 5–6 minutes until soft.',
      'Cool slightly, then blend to a coarse chutney. Serve or store for 2 days in the fridge.'
    ],
    nutrition: { calories: 45, protein: 1, carbs: 8, fat: 1.5, fiber: 2, verified: false },
    relatedProductIds: ['tomato', 'onion', 'chilli', 'garlic'],
    published: true
  },
  {
    slug: 'lauki-ki-sabzi',
    title: 'Lauki Ki Sabzi',
    description: 'Light bottle gourd curry with tomato and a gentle tempering. Easy on the stomach and ready in minutes.',
    image: '/produce/gourd.jpg',
    mealType: 'lunch',
    categories: ['quick-recipes', 'healthy-meals', 'lunch-dinner'],
    seasons: ['summer', 'monsoon'],
    difficulty: 'easy',
    prepMinutes: 5,
    cookMinutes: 15,
    servings: 3,
    ingredients: [
      { productId: 'gourd', name: 'Bottle Gourd', quantity: 1, unit: 'piece', note: 'Peel and cube' },
      { productId: 'tomato', name: 'Tomato', quantity: 250, unit: 'g', note: 'Chopped' },
      { productId: 'onion', name: 'Onion', quantity: 250, unit: 'g', note: 'Chopped' },
      { productId: 'chilli', name: 'Green Chilli', quantity: 25, unit: 'g', note: 'Chopped' },
      { ...oil, productId: '' },
      { ...spices, productId: '' },
      { ...salt, productId: '' }
    ],
    steps: [
      'Heat oil and add a pinch of cumin. Add onion and green chilli, fry until pink.',
      'Add tomatoes and spices. Cook until soft.',
      'Mix in the bottle gourd cubes and salt. Cover and cook for 10–12 minutes on low flame.',
      'Serve hot with roti or rice.'
    ],
    nutrition: { calories: 90, protein: 2, carbs: 12, fat: 4, fiber: 3, verified: false },
    relatedProductIds: ['gourd', 'tomato', 'onion'],
    published: true
  },
  {
    slug: 'mango-lassi',
    title: 'Mango Lassi',
    description: 'A thick, chilled mango yoghurt drink — the quickest way to cool down on a hot afternoon.',
    image: '/produce/mango.jpg',
    mealType: 'snack',
    categories: ['quick-recipes', 'healthy-meals', 'breakfast'],
    seasons: ['summer'],
    difficulty: 'easy',
    prepMinutes: 5,
    cookMinutes: 0,
    servings: 2,
    ingredients: [
      { productId: 'mango', name: 'Mango', quantity: 2, unit: 'piece', note: 'Peeled and cubed' },
      { name: 'Fresh curd (yoghurt)', quantity: 1, unit: 'cup', productId: '', note: 'Chilled' },
      { ...milk, productId: '' },
      { name: 'Sugar', quantity: 2, unit: 'tsp', productId: '', note: 'Optional' }
    ],
    steps: [
      'Put mango cubes, curd, milk and sugar in a blender.',
      'Blend until smooth and frothy. Add ice cubes if you like.',
      'Pour into tall glasses and serve immediately.'
    ],
    nutrition: { calories: 180, protein: 5, carbs: 32, fat: 4, fiber: 2, verified: false },
    relatedProductIds: ['mango'],
    published: true
  },
  {
    slug: 'pumpkin-soup',
    title: 'Creamy Pumpkin Soup',
    description: 'A velvety, mildly sweet pumpkin soup with ginger and garlic — comfort in a bowl.',
    image: '/produce/pumpkin.jpg',
    mealType: 'dinner',
    categories: ['healthy-meals', 'winter-specials'],
    seasons: ['winter', 'monsoon'],
    difficulty: 'easy',
    prepMinutes: 10,
    cookMinutes: 25,
    servings: 3,
    ingredients: [
      { productId: 'pumpkin', name: 'Pumpkin', quantity: 500, unit: 'g', note: 'Peeled and cubed' },
      { productId: 'onion', name: 'Onion', quantity: 250, unit: 'g', note: 'Chopped' },
      { productId: 'ginger', name: 'Ginger', quantity: 50, unit: 'g', note: 'Grated' },
      { productId: 'garlic', name: 'Garlic', quantity: 2, unit: 'piece', note: 'Chopped' },
      { name: 'Butter or oil', quantity: 2, unit: 'tbsp', productId: '', note: 'From your kitchen' },
      { ...salt, productId: '' },
      { name: 'Black pepper', quantity: 1, unit: 'pinch', productId: '', note: 'To taste' }
    ],
    steps: [
      'Melt butter in a pot. Fry garlic, ginger and onion until soft.',
      'Add pumpkin cubes, salt and enough water to cover. Simmer for 15–18 minutes until tender.',
      'Blend until smooth. Add warm water or milk to adjust the thickness.',
      'Season with black pepper and serve hot.'
    ],
    nutrition: { calories: 110, protein: 2, carbs: 18, fat: 4, fiber: 4, verified: false },
    relatedProductIds: ['pumpkin', 'onion', 'ginger', 'garlic'],
    published: true
  },
  {
    slug: 'carrot-apple-juice',
    title: 'Carrot Apple Juice',
    description: 'Fresh carrot and apple juice with lemon and ginger. No sugar needed — ready in 5 minutes.',
    image: '/produce/apple.jpg',
    mealType: 'breakfast',
    categories: ['quick-recipes', 'healthy-meals', 'breakfast'],
    seasons: ['winter', 'spring'],
    difficulty: 'easy',
    prepMinutes: 5,
    cookMinutes: 0,
    servings: 2,
    ingredients: [
      { productId: 'carrot', name: 'Carrot', quantity: 250, unit: 'g', note: 'Washed and trimmed' },
      { productId: 'apple', name: 'Apple', quantity: 2, unit: 'piece', note: 'Cored' },
      { productId: 'lemon', name: 'Lemon', quantity: 1, unit: 'piece', note: 'Juice only' },
      { productId: 'ginger', name: 'Ginger', quantity: 25, unit: 'g', note: 'Optional' }
    ],
    steps: [
      'Wash and chop the carrot and apple.',
      'Run them through a juicer with the ginger. If you do not have a juicer, blend with a little water and strain.',
      'Add lemon juice, stir well and serve fresh.'
    ],
    nutrition: { calories: 95, protein: 1, carbs: 22, fat: 0.5, fiber: 5, verified: false },
    relatedProductIds: ['carrot', 'apple', 'lemon', 'ginger'],
    published: true
  }
];
