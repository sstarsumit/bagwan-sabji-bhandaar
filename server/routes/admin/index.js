import { Router } from 'express';
import multer from 'multer';
import sharp from 'sharp';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { requireAdmin, requirePermission } from '../../middleware/auth.js';
import adminAuthRouter from '../adminAuth.js';
import dashboardRouter from './dashboard.js';
import productsRouter from './products.js';
import pricesRouter from './prices.js';
import ordersRouter from './orders.js';
import deliveriesRouter from './deliveries.js';
import reportsRouter from './reports.js';
import settingsRouter from './settings.js';
import recipesRouter from './recipes.js';
import seasonalRouter from './seasonal.js';
import { hasPermission } from '../../config/roles.js';

const anyPermission = permissions => (req, res, next) => {
  if (!req.admin) return res.status(401).json({ error: 'Admin sign-in required' });
  if (!permissions.some(p => hasPermission(req.admin.adminRole, p))) {
    return res.status(403).json({ error: `Your role (${req.admin.roleLabel}) does not have access to this module` });
  }
  next();
};

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const uploadDir = path.resolve(__dirname, '../../../public/uploads');
fs.mkdirSync(uploadDir, { recursive: true });

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 3 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)) cb(null, true);
    else cb(new Error('Only JPG, PNG or WebP images are allowed'));
  }
});

const router = Router();

// Auth routes (login is public; me/logout protect themselves).
router.use('/auth', adminAuthRouter);

// Everything below requires a valid admin session.
router.use(requireAdmin);

router.use('/dashboard', requirePermission('dashboard'), dashboardRouter);
router.use('/products', productsRouter);
router.use('/prices', requirePermission('prices'), pricesRouter);
router.use('/orders', ordersRouter);
router.use('/deliveries', deliveriesRouter);
router.use('/reports', requirePermission('reports'), reportsRouter);
router.use('/settings', settingsRouter);
router.use('/recipes', requirePermission('content'), recipesRouter);
router.use('/seasonal', requirePermission('content'), seasonalRouter);

// Image upload for products and content -> resized to max 1200px WebP so it fits phone and PC,
// saved in public/uploads and served as /uploads/<file>.
router.post('/uploads', anyPermission(['products', 'content']), (req, res) => {
  upload.single('image')(req, res, async error => {
    if (error) {
      return res.status(400).json({ error: error.message || 'Image upload failed' });
    }
    if (!req.file) return res.status(400).json({ error: 'Choose an image file' });

    try {
      const resized = await sharp(req.file.buffer)
        .rotate()
        .resize({ width: 1200, height: 1200, fit: 'inside', withoutEnlargement: true })
        .webp({ quality: 80 })
        .toBuffer();
      const prefix = req.admin && hasPermission(req.admin.adminRole, 'products') ? 'product' : 'content';
      const filename = `${prefix}-${randomUUID().slice(0, 8)}.webp`;
      fs.writeFileSync(path.join(uploadDir, filename), resized);
      return res.status(201).json({ data: { url: `/uploads/${filename}` } });
    } catch (err) {
      return res.status(400).json({ error: 'Could not read this image. Try another JPG, PNG or WebP file.' });
    }
  });
});

export default router;
