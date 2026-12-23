export interface ProductReview {
  id: string;
  name: string;
  rating: number;
  text: string;
  date: string;
  mine?: boolean;
}

const KEY = 'bagwan-sabji-bhandaar.reviews.v1';

const SEED_NAMES = [
  'Ramesh Sharma',
  'Priya Verma',
  'Ankit Jain',
  'Sunita Devi',
  'Mohit Agarwal',
  'Neha Gupta'
];

const SEED_TEXTS = [
  'Fresh and clean. Packed well and delivered on time.',
  'Good quality. Weight was exact and the price is fair.',
  'Bought {name} for the first time. Very fresh, will order again.',
  'Nice taste and fresh stock. My family liked it.',
  'Delivery was quick. {name} was fresh and neatly packed.'
];

function hash(value: string) {
  let result = 0;
  for (let i = 0; i < value.length; i += 1) result = (result * 31 + value.charCodeAt(i)) >>> 0;
  return result;
}

function daysAgo(days: number) {
  return new Date(Date.now() - days * 86400000).toISOString();
}

export function seedReviews(productId: string, productName: string): ProductReview[] {
  const h = hash(productId);
  const name = productName.toLowerCase();
  return [0, 1, 2].map(index => ({
    id: `${productId}-seed-${index}`,
    name: SEED_NAMES[(h + index * 2) % SEED_NAMES.length],
    rating: index === 0 ? 5 : 4 + ((h + index) % 2),
    text: SEED_TEXTS[(h + index) % SEED_TEXTS.length].replace('{name}', name),
    date: daysAgo((h % 5) + index * 3 + 2)
  }));
}

function readAll(): Record<string, ProductReview[]> {
  if (typeof localStorage === 'undefined') return {};
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) || '{}');
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, ProductReview[]>) : {};
  } catch {
    return {};
  }
}

export function loadReviews(productId: string, productName: string): ProductReview[] {
  const mine = readAll()[productId] ?? [];
  return [...mine, ...seedReviews(productId, productName)];
}

export function addReview(productId: string, input: { name: string; rating: number; text: string }): ProductReview {
  const review: ProductReview = {
    id: typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}`,
    name: input.name,
    rating: input.rating,
    text: input.text,
    date: new Date().toISOString(),
    mine: true
  };
  const all = readAll();
  all[productId] = [review, ...(all[productId] ?? [])];
  try {
    localStorage.setItem(KEY, JSON.stringify(all));
  } catch {
    /* storage unavailable — the review still shows on this screen */
  }
  return review;
}

export function formatReviewDate(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}
