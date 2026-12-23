import type { Order, ShopSettings } from '../lib/api';
import type { Recipe, RecipeMeta, SeasonalCollectionData } from '../lib/contentApi';

const API_BASE = import.meta.env.VITE_API_URL ?? '/api';
const ADMIN_BASE = `${API_BASE}/admin`;
const TOKEN_KEY = 'bsb.adminToken';

export function readAdminToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function writeAdminToken(token: string | null) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* storage unavailable */
  }
}

export interface AdminInfo {
  id: string;
  name: string;
  email: string;
  adminRole: 'owner' | 'inventory_manager' | 'order_manager' | 'delivery_manager' | string;
  roleLabel: string;
  permissions: string[];
}

export function can(admin: AdminInfo | null, permission: string): boolean {
  if (!admin) return false;
  return admin.permissions.includes('*') || admin.permissions.includes(permission);
}

export class AdminApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

let onUnauthorized: (() => void) | null = null;
export function setUnauthorizedHandler(fn: () => void) {
  onUnauthorized = fn;
}

async function adminRequest<T>(path: string, init?: RequestInit & { raw?: boolean }): Promise<T> {
  const token = readAdminToken();
  const isForm = typeof FormData !== 'undefined' && init?.body instanceof FormData;
  const res = await fetch(`${ADMIN_BASE}${path}`, {
    ...init,
    headers: {
      ...(isForm ? {} : { 'Content-Type': 'application/json' }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init?.headers ?? {})
    }
  });
  if (res.status === 401 && !path.startsWith('/auth/login')) {
    writeAdminToken(null);
    onUnauthorized?.();
    throw new AdminApiError('Your session has expired. Please sign in again.', 401);
  }
  if (init?.raw) {
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      throw new AdminApiError((body as { error?: string }).error ?? 'Request failed', res.status);
    }
    return (await res.blob()) as unknown as T;
  }
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new AdminApiError((body as { error?: string }).error ?? `Request failed (${res.status})`, res.status);
  }
  return body as T;
}

/* ----------------------------- Auth ----------------------------- */

export async function adminLogin(email: string, password: string) {
  const res = await adminRequest<{ token: string; expiresAt: string; admin: AdminInfo }>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password })
  });
  writeAdminToken(res.token);
  return res;
}

export async function adminMe(): Promise<AdminInfo> {
  const res = await adminRequest<{ admin: AdminInfo }>('/auth/me');
  return res.admin;
}

export async function adminLogout() {
  try {
    await adminRequest('/auth/logout', { method: 'POST' });
  } catch {
    /* session may already be gone */
  }
  writeAdminToken(null);
}

/* ----------------------------- Types ----------------------------- */

export interface AdminProduct {
  id: string;
  name: string;
  emoji: string;
  image: string;
  color: string;
  price: number;
  costPrice: number;
  category: string;
  saleType: 'weight' | 'piece';
  unit: string;
  presets: number[];
  minQty: number;
  stepQty: number;
  maxQty: number | null;
  stockKg: number;
  stockQty: number;
  lowStockThreshold: number;
  enabled: boolean;
  inStock: boolean;
  seasonal: boolean;
  popular: boolean;
  freshlyArrived: boolean;
  tagline: string;
  description: string;
  origin: string;
  freshness: string;
  availableUnits: number;
  lowStock: boolean;
  rating?: number;
  reviews?: number;
}

export interface WhatsAppStatus {
  configured: boolean;
  phoneNumberIdMasked: string;
  accessTokenSet: boolean;
  apiVersion: string;
  templates: { ownerOrder: string; customerUpdate: string };
}

export interface PriceRow {
  _id: string;
  productId: string;
  productName: string;
  saleType: 'weight' | 'piece';
  unit: string;
  oldPrice: number;
  newPrice: number;
  changedByName: string;
  changedByRole: string;
  source: string;
  status: 'applied' | 'scheduled' | 'cancelled';
  scheduledFor?: string | null;
  appliedAt?: string | null;
  createdAt: string;
}

export interface NotificationLog {
  _id: string;
  to: string;
  recipientType: string;
  event: string;
  orderRef: string;
  message: string;
  status: 'sent' | 'failed' | 'skipped';
  error: string;
  attempts: number;
  createdAt: string;
}

export interface DeliveryPerson {
  _id: string;
  name: string;
  phone: string;
  active: boolean;
  isDemo?: boolean;
  lastLatitude?: number | null;
  lastLongitude?: number | null;
  lastLocationAt?: string | null;
}

export type AdminSettings = ShopSettings & {
  publicUrl: string;
  notificationPrefs: { sound: boolean; ownerWhatsapp: boolean; customerWhatsapp: boolean };
};

/* ----------------------------- Dashboard ----------------------------- */

export interface DashboardData {
  metrics: {
    todayOrders: number;
    todayRevenue: number;
    pendingOrders: number;
    completedToday: number;
    availableProducts: number;
    totalProducts: number;
    lowStockCount: number;
  };
  lowStock: {
    id: string;
    name: string;
    image: string;
    saleType: 'weight' | 'piece';
    unit: string;
    price: number;
    stockUnits: number;
    lowStockThreshold: number;
    inStock: boolean;
  }[];
  recentOrders: Order[];
  salesOverview: { date: string; label: string; orders: number; revenue: number }[];
  whatsapp: WhatsAppStatus;
  shop: {
    shopName: string;
    deliveryRadiusKm: number;
    freeDeliveryWithinKm: number;
    deliveryFee: number;
    minOrderValue: number;
    paymentOptions: string[];
    openingHours: string;
  };
}

export const getDashboard = () =>
  adminRequest<{ data: DashboardData }>('/dashboard').then(r => r.data);

/* ----------------------------- Products ----------------------------- */

export const getAdminProducts = () =>
  adminRequest<{ data: AdminProduct[] }>('/products').then(r => r.data);

export const createAdminProduct = (body: Record<string, unknown>) =>
  adminRequest<{ data: AdminProduct }>('/products', { method: 'POST', body: JSON.stringify(body) }).then(r => r.data);

export const updateAdminProduct = (id: string, body: Record<string, unknown>) =>
  adminRequest<{ data: AdminProduct }>(`/products/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(body)
  }).then(r => r.data);

export const deleteAdminProduct = (id: string) =>
  adminRequest<{ ok: boolean }>(`/products/${encodeURIComponent(id)}`, { method: 'DELETE' });

export const adjustAdminStock = (id: string, body: { delta?: number; absolute?: number; reason?: string }) =>
  adminRequest<{ data: AdminProduct }>(`/products/${encodeURIComponent(id)}/stock`, {
    method: 'POST',
    body: JSON.stringify(body)
  }).then(r => r.data);

export interface InventoryTransaction {
  _id: string;
  productId: string;
  productName: string;
  type: string;
  delta: number;
  reason: string;
  orderRef?: string;
  createdAt: string;
}

export const getInventoryTransactions = (limit = 100) =>
  adminRequest<{ data: InventoryTransaction[] }>(`/products/inventory/transactions?limit=${limit}`).then(r => r.data);

export async function uploadProductImage(file: File): Promise<string> {
  const form = new FormData();
  form.append('image', file);
  const res = await adminRequest<{ data: { url: string } }>('/uploads', { method: 'POST', body: form });
  return res.data.url;
}

/* ----------------------------- Prices ----------------------------- */

export interface PricesData {
  products: AdminProduct[];
  today: PriceRow[];
  scheduled: PriceRow[];
  history: PriceRow[];
  summary: { date: string; totalChanges: number; increased: number; decreased: number };
}

export const getPrices = () => adminRequest<{ data: PricesData }>('/prices').then(r => r.data);

export const setProductPrice = (id: string, price: number, scheduledFor?: string) =>
  adminRequest<{ data: { product: AdminProduct; history: PriceRow; scheduled: boolean } }>(
    `/prices/${encodeURIComponent(id)}`,
    { method: 'POST', body: JSON.stringify({ price, scheduledFor }) }
  ).then(r => r.data);

export const bulkPriceChange = (body: { ids?: string[]; category?: string; percent: number; scheduledFor?: string }) =>
  adminRequest<{ data: { changes: { name: string; oldPrice: number; newPrice: number }[]; count: number; scheduled: boolean } }>(
    '/prices/bulk',
    { method: 'POST', body: JSON.stringify(body) }
  ).then(r => r.data);

export const restorePrice = (historyId: string) =>
  adminRequest<{ data: { product: AdminProduct; history: PriceRow } }>(`/prices/restore/${historyId}`, {
    method: 'POST'
  }).then(r => r.data);

export const cancelScheduledPrice = (id: string) =>
  adminRequest<{ data: PriceRow }>(`/prices/scheduled/${id}/cancel`, { method: 'POST' }).then(r => r.data);

/* ----------------------------- Orders ----------------------------- */

export const getAdminOrders = (params: { status?: string; search?: string } = {}) => {
  const query = new URLSearchParams();
  if (params.status) query.set('status', params.status);
  if (params.search) query.set('search', params.search);
  const qs = query.toString();
  return adminRequest<{ data: Order[]; transitions: Record<string, string[]> }>(`/orders${qs ? `?${qs}` : ''}`);
};

export const getAdminOrder = (reference: string) =>
  adminRequest<{ data: Order }>(`/orders/${encodeURIComponent(reference)}`).then(r => r.data);

export const updateOrderStatus = (reference: string, status: string, reason = '') =>
  adminRequest<{ data: Order; notification: NotificationLog | null }>(
    `/orders/${encodeURIComponent(reference)}/status`,
    { method: 'PATCH', body: JSON.stringify({ status, reason }) }
  );

export const assignDeliveryPerson = (reference: string, deliveryPersonId: string) =>
  adminRequest<{ data: Order }>(`/orders/${encodeURIComponent(reference)}/assign`, {
    method: 'PATCH',
    body: JSON.stringify({ deliveryPersonId })
  }).then(r => r.data);

export const updatePaymentStatus = (reference: string, paymentStatus: string) =>
  adminRequest<{ data: Order }>(`/orders/${encodeURIComponent(reference)}/payment`, {
    method: 'PATCH',
    body: JSON.stringify({ paymentStatus })
  }).then(r => r.data);

export const sendInvoiceWhatsApp = (reference: string) =>
  adminRequest<{ data: NotificationLog }>(`/orders/${encodeURIComponent(reference)}/send-invoice`, {
    method: 'POST'
  }).then(r => r.data);

export async function downloadAdminInvoice(reference: string) {
  const blob = await adminRequest<Blob>(`/orders/${encodeURIComponent(reference)}/invoice.pdf`, { raw: true });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `invoice-${reference}.pdf`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/* ----------------------------- Deliveries ----------------------------- */

export interface DeliveryBoard {
  persons: DeliveryPerson[];
  activeOrders: Order[];
  deliveredToday: Order[];
  deliveredRecent: Order[];
}

export const getDeliveryBoard = () =>
  adminRequest<{ data: DeliveryBoard }>('/deliveries/board').then(r => r.data);

export const createDeliveryPerson = (body: { name: string; phone: string }) =>
  adminRequest<{ data: DeliveryPerson }>('/deliveries/persons', {
    method: 'POST',
    body: JSON.stringify(body)
  }).then(r => r.data);

export const updateDeliveryPerson = (id: string, body: Partial<{ name: string; phone: string; active: boolean }>) =>
  adminRequest<{ data: DeliveryPerson }>(`/deliveries/persons/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(body)
  }).then(r => r.data);

export const deleteDeliveryPerson = (id: string) =>
  adminRequest<{ ok: boolean }>(`/deliveries/persons/${id}`, { method: 'DELETE' });

export const shareDeliveryPersonLocation = (id: string, latitude: number, longitude: number) =>
  adminRequest<{ data: DeliveryPerson }>(`/deliveries/persons/${id}/location`, {
    method: 'POST',
    body: JSON.stringify({ latitude, longitude })
  }).then(r => r.data);

export const stopDeliveryPersonLocation = (id: string) =>
  adminRequest<{ data: DeliveryPerson }>(`/deliveries/persons/${id}/location`, { method: 'DELETE' }).then(r => r.data);

/* ----------------------------- Reports ----------------------------- */

export interface ReportData {
  range: { from: string; to: string };
  totals: {
    orders: number;
    allOrders: number;
    revenue: number;
    productRevenue: number;
    averageOrderValue: number;
    cancelledOrders: number;
    cancelledValue: number;
    totalDiscount: number;
    totalDelivery: number;
    estimatedGrossProfit: number;
    costDataMissing: boolean;
  };
  daily: { date: string; label: string; orders: number; revenue: number }[];
  bestSelling: { productId: string; name: string; quantityLabel: string; revenue: number; orders: number }[];
  lowSelling: { productId: string; name: string; quantityLabel?: string; revenue: number; stockLabel: string }[];
  stockConsumption: { productId: string; name: string; quantityLabel: string; revenue: number; remainingLabel: string }[];
  orders: Order[];
}

export const getReport = (from: string, to: string) =>
  adminRequest<{ data: ReportData }>(`/reports?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`).then(
    r => r.data
  );

export async function downloadReportCsv(type: 'orders' | 'products' | 'daily', from: string, to: string) {
  const blob = await adminRequest<Blob>(
    `/reports/export?type=${type}&from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`,
    { raw: true }
  );
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${type}-report-${from}_to_${to}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/* ----------------------------- Settings ----------------------------- */

export const getAdminSettings = () =>
  adminRequest<{ data: AdminSettings; whatsapp: WhatsAppStatus }>('/settings');

export const saveAdminSettings = (patch: Partial<AdminSettings>) =>
  adminRequest<{ data: AdminSettings; whatsapp: WhatsAppStatus }>('/settings', {
    method: 'PUT',
    body: JSON.stringify(patch)
  });

export const getNotificationLogs = () =>
  adminRequest<{ data: NotificationLog[] }>('/settings/notifications?limit=100').then(r => r.data);

export const sendTestNotification = (to?: string) =>
  adminRequest<{ data: NotificationLog }>('/settings/notifications/test', {
    method: 'POST',
    body: JSON.stringify({ to })
  }).then(r => r.data);

export const retryNotification = (id: string) =>
  adminRequest<{ data: NotificationLog }>(`/settings/notifications/${id}/retry`, { method: 'POST' }).then(r => r.data);

/* ----------------------------- Recipes & seasonal (content) ----------------------------- */

export interface AdminContentProduct {
  id: string;
  name: string;
  image: string;
  saleType: 'weight' | 'piece';
  unit: string;
  price: number;
}

export interface AdminRecipesPayload {
  data: Recipe[];
  meta: RecipeMeta;
  products: AdminContentProduct[];
}

export const getAdminRecipes = () => adminRequest<AdminRecipesPayload>('/recipes');

export const createAdminRecipe = (body: Record<string, unknown>) =>
  adminRequest<{ data: Recipe }>('/recipes', { method: 'POST', body: JSON.stringify(body) }).then(r => r.data);

export const updateAdminRecipe = (slug: string, body: Record<string, unknown>) =>
  adminRequest<{ data: Recipe }>(`/recipes/${encodeURIComponent(slug)}`, {
    method: 'PATCH',
    body: JSON.stringify(body)
  }).then(r => r.data);

export const deleteAdminRecipe = (slug: string) =>
  adminRequest<{ ok: boolean }>(`/recipes/${encodeURIComponent(slug)}`, { method: 'DELETE' });

export const uploadContentImage = (file: File) => uploadProductImage(file);

export const getAdminSeasonal = () =>
  adminRequest<{ data: SeasonalCollectionData[]; seasons: string[] }>('/seasonal');

export const updateAdminSeasonal = (season: string, patch: Record<string, unknown>) =>
  adminRequest<{ data: SeasonalCollectionData }>(`/seasonal/${encodeURIComponent(season)}`, {
    method: 'PATCH',
    body: JSON.stringify(patch)
  }).then(r => r.data);
