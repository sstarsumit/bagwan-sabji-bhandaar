import 'dotenv/config';
import http from 'node:http';
import express from 'express';
import cors from 'cors';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { connectDatabase, isDatabaseConnected } from './config/db.js';
import { storeMode } from './repositories/productRepo.js';
import { ensureCatalog } from './bootstrap.js';
import { ensureOwner } from './repositories/userRepo.js';
import productsRouter from './routes/products.js';
import ordersRouter from './routes/orders.js';
import authRouter from './routes/auth.js';
import invoicesRouter from './routes/invoices.js';
import publicSettingsRouter from './routes/publicSettings.js';
import geoRouter from './routes/geo.js';
import recipesRouter from './routes/recipes.js';
import seasonalRouter from './routes/seasonal.js';
import adminRouter from './routes/admin/index.js';
import { initRealtime } from './realtime.js';
import { startScheduler } from './services/scheduler.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
// Local dev uses API_PORT. Cloud hosts such as Render set PORT.
const PORT = Number(process.env.API_PORT) || Number(process.env.PORT) || 5000;

app.use(cors({ origin: process.env.CLIENT_ORIGIN?.split(',') ?? true }));
app.use(express.json({ limit: '256kb' }));

// Uploaded product images (saved by the admin panel).
const uploadDir = path.resolve(__dirname, '../public/uploads');
fs.mkdirSync(uploadDir, { recursive: true });
app.use('/uploads', express.static(uploadDir, { maxAge: '7d' }));

app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'bagwan-sabji-bhandaar-api',
    store: storeMode(),
    database: isDatabaseConnected() ? 'connected' : 'in-memory fallback',
    time: new Date().toISOString()
  });
});

app.use('/api/auth', authRouter);
app.use('/api/products', productsRouter);
app.use('/api/orders', ordersRouter);
app.use('/api/invoice', invoicesRouter);
app.use('/api/settings', publicSettingsRouter);
app.use('/api/geo', geoRouter);
app.use('/api/recipes', recipesRouter);
app.use('/api/seasonal', seasonalRouter);
app.use('/api/admin', adminRouter);

// Production: serve the built React app (shop + admin) from the same server.
const distDir = path.resolve(__dirname, '../dist');
if (fs.existsSync(path.join(distDir, 'index.html'))) {
  app.use(express.static(distDir, { index: false, maxAge: '1h' }));
  app.get(/^\/(?!api\/|uploads\/|socket\.io\/).*/, (_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

app.use((_req, res) => res.status(404).json({ error: 'Route not found' }));

// eslint-disable-next-line no-unused-vars
app.use((error, _req, res, _next) => {
  console.error('[api]', error);
  if (error?.name === 'ValidationError') {
    return res.status(400).json({ error: error.message });
  }
  if (error?.name === 'CastError') {
    return res.status(400).json({ error: 'Invalid identifier' });
  }
  res.status(error?.status || 500).json({ error: error?.status ? error.message : 'Something went wrong on the kitchen floor' });
});

const connection = await connectDatabase();

if (connection.connected) {
  const owner = await ensureOwner();
  if (owner.created) {
    console.log(`  Owner account       →  ${owner.email} (password from OWNER_PASSWORD or default, change it soon)`);
  }
  await ensureCatalog();
}

const server = http.createServer(app);
initRealtime(server);
startScheduler();

server.listen(PORT, () => {
  console.log(`\n  Bagwan Sabji Bhandaar API  →  http://localhost:${PORT}/api`);
  if (connection.connected) {
    console.log('  MongoDB             →  connected');
    console.log('  Admin panel         →  /#/admin');
  } else {
    console.log(`  MongoDB             →  not connected (${connection.reason})`);
    console.log('  Store               →  in-memory fallback (customer shop works; admin needs MongoDB)');
  }
});
