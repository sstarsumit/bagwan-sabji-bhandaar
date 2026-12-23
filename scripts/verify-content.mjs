/**
 * Checks the recipes, seasonal collections and content-admin APIs.
 * Run with the API server up:  node scripts/verify-content.mjs
 */
const BASE = process.env.API_URL || 'http://127.0.0.1:5000/api';
let passed = 0;
let failed = 0;

function check(name, condition, extra = '') {
  if (condition) {
    passed += 1;
    console.log(`  ok  ${name}`);
  } else {
    failed += 1;
    console.log(`FAIL  ${name}${extra ? ` — ${extra}` : ''}`);
    process.exitCode = 1;
  }
}

async function call(path, { method = 'GET', token, body } = {}) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    },
    body: body ? JSON.stringify(body) : undefined
  });
  const json = await res.json().catch(() => ({}));
  return { status: res.status, json };
}

console.log('\nPublic content');
const list = await call('/recipes');
check('public recipes list works', list.status === 200 && Array.isArray(list.json.data) && list.json.data.length > 0);
check('public list only has published recipes', (list.json.data ?? []).every(r => r.published));
const filtered = await call('/recipes?q=halwa&category=winter-specials&difficulty=medium');
check('recipe filters work', filtered.status === 200 && filtered.json.data.some(r => r.slug === 'gajar-ka-halwa'));
const byProduct = await call('/recipes/for-product/carrot');
check('recipes for product works', byProduct.status === 200 && Array.isArray(byProduct.json.data) && byProduct.json.data.length > 0);
const detail = await call('/recipes/palak-paneer');
const spinach = detail.json.data?.ingredients?.find(i => i.productId === 'spinach');
check('recipe detail has live product data', detail.status === 200 && spinach?.product?.price > 0 && typeof spinach?.product?.available === 'boolean');
check('pantry ingredient has no product', detail.json.data?.ingredients?.some(i => !i.productId && i.product === null));
const missing = await call('/recipes/does-not-exist');
check('unknown recipe returns 404', missing.status === 404);
const active = await call('/seasonal/active');
check('active seasonal collection has live products', active.status === 200 && active.json.data && Array.isArray(active.json.data.products));
check('seasonal products are resolved from catalog', (active.json.data?.products ?? []).every(p => p.price > 0 && p.availableUnits > 0));

console.log('\nAdmin auth and validation');
const noAuth = await call('/admin/recipes');
check('admin recipes require admin auth', noAuth.status === 401);
const noAuthSeasonal = await call('/admin/seasonal');
check('admin seasonal requires admin auth', noAuthSeasonal.status === 401);

const login = await call('/admin/auth/login', {
  method: 'POST',
  body: { email: process.env.OWNER_EMAIL || 'owner@bagwansabji.in', password: process.env.OWNER_PASSWORD || 'Bagwan@2026' }
});
check('owner login works', login.status === 200 && Boolean(login.json.token), JSON.stringify(login.json));
const token = login.json.token;

const customerLogin = await call('/auth/login', { method: 'POST', body: { email: 'nobody@example.com', password: 'wrong' } });
check('customer login for missing user is rejected', customerLogin.status === 401);

const badRecipe = await call('/admin/recipes', { method: 'POST', token, body: { title: 'A', ingredients: [], steps: [] } });
check('invalid recipe name is rejected', badRecipe.status === 400);
const badUnit = await call('/admin/recipes', {
  method: 'POST',
  token,
  body: { title: 'Bad unit recipe', ingredients: [{ name: 'Tomato', quantity: 100, unit: 'bucket' }] }
});
check('invalid ingredient unit is rejected', badUnit.status === 400, JSON.stringify(badUnit.json));
const badProduct = await call('/admin/recipes', {
  method: 'POST',
  token,
  body: { title: 'Bad product recipe', ingredients: [{ productId: 'not-a-product', name: 'Ghost', quantity: 100, unit: 'g' }] }
});
check('unknown ingredient product is rejected', badProduct.status === 400, JSON.stringify(badProduct.json));

console.log('\nAdmin recipe CRUD');
const title = `Verify Test Sabzi ${Date.now().toString(36)}`;
const created = await call('/admin/recipes', {
  method: 'POST',
  token,
  body: {
    title,
    description: 'Created by the verification script.',
    image: '/produce/tomato.jpg',
    mealType: 'lunch',
    difficulty: 'easy',
    categories: ['quick-recipes'],
    seasons: ['winter'],
    prepMinutes: 5,
    cookMinutes: 10,
    servings: 2,
    ingredients: [
      { productId: 'tomato', name: 'Tomato', quantity: 250, unit: 'g', note: '' },
      { name: 'Salt', quantity: 1, unit: 'pinch', note: '' }
    ],
    steps: ['Chop the tomatoes.', 'Cook for 10 minutes.'],
    relatedProductIds: ['tomato'],
    published: false
  }
});
const slug = created.json.data?.slug || '';
check('admin can create a draft recipe', created.status === 201 && slug.startsWith('verify-test-sabzi'), JSON.stringify(created.json));
check('draft recipe is hidden from public', (await call(`/recipes/${slug}`)).status === 404);

const badStep = await call(`/admin/recipes/${slug}`, { method: 'PATCH', token, body: { prepMinutes: -5 } });
check('negative prep time is rejected', badStep.status === 400);

const updated = await call(`/admin/recipes/${slug}`, { method: 'PATCH', token, body: { published: true, cookMinutes: 12 } });
check('admin can edit and publish a recipe', updated.status === 200 && updated.json.data?.published === true && updated.json.data?.cookMinutes === 12);

const pub = await call(`/recipes/${slug}`);
check('published recipe is visible with live product price', pub.status === 200 && pub.json.data?.ingredients?.[0]?.product?.price > 0);

const removed = await call(`/admin/recipes/${slug}`, { method: 'DELETE', token });
check('admin can delete a recipe', removed.status === 200);
check('deleted recipe is gone', (await call(`/recipes/${slug}`)).status === 404);

console.log('\nAdmin seasonal collections');
const all = await call('/admin/seasonal', { token });
check('admin seasonal list has 4 seasons', all.status === 200 && all.json.data?.length === 4);

const badDiscount = await call('/admin/seasonal/winter', { method: 'PATCH', token, body: { discountPercent: 200 } });
check('discount above 90 is rejected', badDiscount.status === 400);
const badProductSeasonal = await call('/admin/seasonal/winter', { method: 'PATCH', token, body: { productIds: ['ghost-veg'] } });
check('unknown seasonal product is rejected', badProductSeasonal.status === 400);
const badDates = await call('/admin/seasonal/winter', {
  method: 'PATCH',
  token,
  body: { autoSchedule: true, startDate: '2027-01-10T00:00:00.000Z', endDate: '2027-01-01T00:00:00.000Z' }
});
check('end date before start date is rejected', badDates.status === 400);
const badSeason = await call('/admin/seasonal/monsoon-x', { method: 'PATCH', token, body: { title: 'x' } });
check('unknown season returns 404', badSeason.status === 404);

const original = all.json.data.find(c => c.season === 'winter');
const activateSummer = await call('/admin/seasonal/summer', { method: 'PATCH', token, body: { active: true } });
check('admin can switch the active season', activateSummer.status === 200 && activateSummer.json.data?.active === true);
const activeNow = await call('/seasonal/active');
check('homepage active collection follows the admin selection', activeNow.json.data?.season === 'summer');
const afterSwitch = await call('/admin/seasonal', { token });
const activeCount = afterSwitch.json.data.filter(c => c.active).length;
check('only one season stays active', activeCount === 1);

await call('/admin/seasonal/winter', { method: 'PATCH', token, body: { active: true } });

// Schedule test: turn scheduling on with a future window for summer, then make it active -> should not go live.
const future = new Date(Date.now() + 7 * 24 * 3600 * 1000).toISOString();
const past = new Date(Date.now() - 3600 * 1000).toISOString();
const scheduled = await call('/admin/seasonal/summer', {
  method: 'PATCH',
  token,
  body: { autoSchedule: true, startDate: future, endDate: new Date(Date.now() + 14 * 24 * 3600 * 1000).toISOString() }
});
check('admin can set automatic dates', scheduled.status === 200 && scheduled.json.data?.autoSchedule === true);
// summer is no longer active (winter re-activated above), so force it active while still out of window
const outOfWindow = await call('/admin/seasonal/summer', { method: 'PATCH', token, body: { active: true } });
const notLive = await call('/seasonal/active');
check('collection outside its automatic dates is not shown', outOfWindow.status === 200 && notLive.json.data?.season !== 'summer');

// Make summer window current and confirm it goes live automatically.
await call('/admin/seasonal/summer', { method: 'PATCH', token, body: { startDate: past } });
const autoLive = await call('/seasonal/active');
check('collection inside its automatic dates goes live', autoLive.json.data?.season === 'summer');

// Unpublish stops it from showing.
await call('/admin/seasonal/summer', { method: 'PATCH', token, body: { published: false } });
const afterUnpublish = await call('/seasonal/active');
check('unpublished collection is not shown', afterUnpublish.json.data?.season !== 'summer');

// Restore the original winter collection.
await call('/admin/seasonal/summer', {
  method: 'PATCH',
  token,
  body: {
    active: false,
    published: true,
    autoSchedule: false,
    startDate: null,
    endDate: null
  }
});
await call('/admin/seasonal/winter', {
  method: 'PATCH',
  token,
  body: {
    active: original.active,
    published: original.published,
    title: original.title,
    headline: original.headline,
    description: original.description,
    bannerImage: original.bannerImage,
    productIds: original.productIds,
    animationEnabled: original.animationEnabled,
    discountPercent: original.discountPercent,
    autoSchedule: original.autoSchedule,
    startDate: original.startDate,
    endDate: original.endDate
  }
});
const restored = await call('/seasonal/active');
check('winter collection restored as active', restored.json.data?.season === 'winter');

console.log(`\n${passed} passed, ${failed} failed`);
