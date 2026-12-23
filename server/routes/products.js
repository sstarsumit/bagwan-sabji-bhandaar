import { Router } from 'express';
import {
  listVegetables,
  getVegetable,
  listCategories,
  listBaskets,
  merchandising,
  storeMode
} from '../repositories/productRepo.js';

const router = Router();

router.get('/', async (req, res, next) => {
  try {
    const { category, q, seasonal, popular, fresh } = req.query;
    const items = await listVegetables({
      category,
      search: q,
      seasonal: seasonal === 'true',
      popular: popular === 'true',
      freshlyArrived: fresh === 'true'
    });
    res.json({ data: items, count: items.length, store: storeMode() });
  } catch (error) {
    next(error);
  }
});

router.get('/categories', async (_req, res, next) => {
  try {
    res.json({ data: await listCategories() });
  } catch (error) {
    next(error);
  }
});

router.get('/baskets', (_req, res) => {
  res.json({ data: listBaskets() });
});

router.get('/merchandising', (_req, res) => {
  res.json({ data: merchandising() });
});

router.get('/:id', async (req, res, next) => {
  try {
    const item = await getVegetable(req.params.id);
    if (!item) return res.status(404).json({ error: 'Product not found' });
    res.json({ data: item });
  } catch (error) {
    next(error);
  }
});

export default router;
