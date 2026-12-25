import {
  FALLBACK_PRODUCTS,
  FALLBACK_CATEGORIES,
  FALLBACK_BASKETS,
  produceImage,
  type Product,
  type Category,
  type BasketPlan
} from '../data/veggies';
import { withQuantityDefaults } from './quantity';

const BASE = import.meta.env.VITE_API_URL ?? '/api';
const TIMEOUT_MS = 8000;

const TOKEN_KEY = 'bsb.token';

export function readToken(): string | null {
  if (typeof localStorage === 'undefined') return null;
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function writeToken(token: string | null) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* storage unavailable */
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  const token = readToken();
  try {
    const res = await fetch(`${BASE}${path}`, {
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      },
      signal: controller.signal,
      ...init
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error((body as { error?: string }).error ?? `Request failed (${res.status})`);
    }
    return body as T;
  } finally {
    clearTimeout(timer);
  }
}

export type ApiStatus = 'live' | 'fallback';

export async function fetchProducts(): Promise<{ products: Product[]; status: ApiStatus }> {
  try {
    const { data } = await request<{ data: Partial<Product>[] }>('/products');
    if (!data?.length) throw new Error('empty catalog');
    return {
      products: data.map(product =>
        withQuantityDefaults({ ...product, image: product.image || produceImage(String(product.id)) })
      ),
      status: 'live'
    };
  } catch {
    return { products: FALLBACK_PRODUCTS.map(p => withQuantityDefaults(p)), status: 'fallback' };
  }
}

export async function fetchCategories(): Promise<Category[]> {
  try {
    const { data } = await request<{ data: Category[] }>('/products/categories');
    if (!data?.length) return FALLBACK_CATEGORIES;
    return data.map(category => ({
      ...category,
      image: category.image || FALLBACK_CATEGORIES.find(c => c.id === category.id)?.image || produceImage('tomato')
    }));
  } catch {
    return FALLBACK_CATEGORIES;
  }
}

export async function fetchBaskets(): Promise<BasketPlan[]> {
  try {
    const { data } = await request<{ data: BasketPlan[] }>('/products/baskets');
    if (!data?.length) return FALLBACK_BASKETS;
    return data.map(basket => ({ ...basket, image: basket.image || '/produce/basket.jpg' }));
  } catch {
    return FALLBACK_BASKETS;
  }
}

/* ---------------------------------------------------------------- */
/*  Public shop settings                                             */
/* ---------------------------------------------------------------- */

export interface ShopSettings {
  shopName: string;
  logo: string;
  phone: string;
  whatsappNumber: string;
  address: string;
  city: string;
  openingHours: string;
  shopLat: number | null;
  shopLng: number | null;
  deliveryRadiusKm: number;
  freeDeliveryWithinKm: number;
  deliveryFee: number;
  minOrderValue: number;
  freeDeliveryAbove: number;
  paymentOptions: string[];
  upiId: string;
}

export const DEFAULT_SHOP_SETTINGS: ShopSettings = {
  shopName: 'Bagwan Sabji Bhandaar',
  logo: '/brand/logo.webp',
  phone: '+917610949115',
  whatsappNumber: '917610949115',
  address: 'A-95, Shop No. 5, Vijay Nagar, Kartarpur, Gopal Pura Mode, Jaipur, Rajasthan 302006',
  city: 'Jaipur',
  openingHours: 'Mon–Sat, 7:00 am – 8:00 pm',
  shopLat: null,
  shopLng: null,
  deliveryRadiusKm: 2,
  freeDeliveryWithinKm: 2,
  deliveryFee: 29,
  minOrderValue: 50,
  freeDeliveryAbove: 50,
  paymentOptions: ['cod'],
  upiId: ''
};

export async function fetchShopSettings(): Promise<ShopSettings> {
  try {
    const { data } = await request<{ data: ShopSettings }>('/settings');
    return { ...DEFAULT_SHOP_SETTINGS, ...data };
  } catch {
    return DEFAULT_SHOP_SETTINGS;
  }
}

/* ---------------------------------------------------------------- */
/*  Location, distance check                                         */
/* ---------------------------------------------------------------- */

export interface ReverseGeocodeResult {
  fullAddress: string;
  houseNumber: string;
  street: string;
  locality: string;
  landmark: string;
  city: string;
  state: string;
  pincode: string;
  latitude: number;
  longitude: number;
  source?: string;
}

/** Server turns coordinates into a readable address (Google or OpenStreetMap). */
export async function reverseGeocode(latitude: number, longitude: number): Promise<ReverseGeocodeResult> {
  const { data } = await request<{ data: ReverseGeocodeResult }>(
    `/geo/reverse?lat=${encodeURIComponent(latitude)}&lng=${encodeURIComponent(longitude)}`
  );
  return data;
}

export interface DeliveryCheck {
  shopConfigured: boolean;
  withinRadius: boolean | null;
  freeDelivery: boolean | null;
  distanceKm: number | null;
  deliveryFee: number | null;
  deliveryRadiusKm: number;
  freeDeliveryWithinKm: number;
  standardFee: number;
}

/** Server-side distance check from the shop pin (Haversine formula). */
export async function checkDelivery(latitude: number, longitude: number): Promise<DeliveryCheck> {
  const { data } = await request<{ data: DeliveryCheck }>('/geo/check', {
    method: 'POST',
    body: JSON.stringify({ latitude, longitude })
  });
  return data;
}

/* ---------------------------------------------------------------- */
/*  Orders                                                           */
/* ---------------------------------------------------------------- */

/** Quantity is in internal units: grams (weight) or pieces (piece). */
export interface OrderLine {
  productId: string;
  quantity: number;
}

export interface OrderCustomer {
  name: string;
  phone: string;
  house?: string;
  street?: string;
  locality?: string;
  landmark?: string;
  city?: string;
  state?: string;
  pincode?: string;
  address?: string;
  latitude?: number | null;
  longitude?: number | null;
}

export interface PlaceOrderInput {
  items: OrderLine[];
  customer: OrderCustomer;
  instructions?: string;
  paymentMethod?: string;
  couponCode?: string;
  idempotencyKey?: string;
  slot?: string;
}

export interface OrderItem {
  productId: string;
  name: string;
  image?: string;
  emoji?: string;
  saleType: 'weight' | 'piece';
  unit: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
}

export type OrderStatus =
  | 'NEW'
  | 'ACCEPTED'
  | 'PACKING'
  | 'READY'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED'
  | 'CANCELLED'
  | 'REJECTED';

export interface Order {
  reference: string;
  invoiceNumber?: string;
  items: OrderItem[];
  subtotal: number;
  discount: number;
  couponCode?: string;
  deliveryFee: number;
  total: number;
  status: OrderStatus | string;
  statusReason?: string;
  slot: string;
  instructions?: string;
  paymentMethod?: string;
  paymentStatus?: string;
  customer?: OrderCustomer;
  deliveryPersonName?: string;
  deliveryPersonPhone?: string;
  deliveryPersonLocation?: { latitude: number; longitude: number; lastLocationAt: string } | null;
  distanceKm?: number;
  deliveredAt?: string;
  createdAt?: string;
  statusHistory?: { status: string; at: string; by?: string; byName?: string; note?: string }[];
  userId?: string;
}

export async function placeOrder(
  input: PlaceOrderInput
): Promise<{ order: Order; status: ApiStatus; notification?: { status: string; error?: string } }> {
  const body = await request<{ data: Order; notification?: { status: string; error?: string } }>('/orders', {
    method: 'POST',
    body: JSON.stringify(input)
  });
  return { order: body.data, status: 'live', notification: body.notification };
}

export async function fetchHealth(): Promise<{ store: string; database: string } | null> {
  try {
    return await request<{ store: string; database: string }>('/health');
  } catch {
    return null;
  }
}

/** Downloads an invoice PDF. Pass either the customer token (default) or an admin token. */
export async function downloadInvoicePdf(reference: string, opts?: { adminToken?: string; path?: string }) {
  const token = opts?.adminToken ?? readToken();
  const path = opts?.path ?? `/api/orders/${encodeURIComponent(reference)}/invoice.pdf`;
  const res = await fetch(path, {
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({ error: 'Could not download the invoice' }));
    throw new Error((body as { error?: string }).error ?? 'Could not download the invoice');
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `invoice-${reference}.pdf`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/* ---------------------------------------------------------------- */
/*  Accounts, addresses, history                                     */
/* ---------------------------------------------------------------- */

export interface Address {
  id: string;
  label: string;
  line1: string;
  line2?: string;
  city: string;
  state?: string;
  pincode: string;
  landmark?: string;
  houseNumber?: string;
  street?: string;
  locality?: string;
  fullAddress?: string;
  latitude?: number | null;
  longitude?: number | null;
  isDefault: boolean;
}

export interface User {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: string;
  addresses: Address[];
  createdAt?: string;
}

export interface AuthResponse {
  token: string;
  user: User;
}

export async function apiRegister(input: {
  name: string;
  email: string;
  phone?: string;
  password: string;
}): Promise<AuthResponse> {
  return request<AuthResponse>('/auth/register', {
    method: 'POST',
    body: JSON.stringify(input)
  });
}

export type LoginInput = { email: string; password: string } | { phone: string; address: string };

export async function apiLogin(input: LoginInput): Promise<AuthResponse> {
  return request<AuthResponse>('/auth/login', {
    method: 'POST',
    body: JSON.stringify(input)
  });
}

export async function apiMe(): Promise<User> {
  const { user } = await request<{ user: User }>('/auth/me');
  return user;
}

export async function apiUpdateProfile(patch: { name?: string; phone?: string }): Promise<User> {
  const { user } = await request<{ user: User }>('/auth/profile', {
    method: 'PATCH',
    body: JSON.stringify(patch)
  });
  return user;
}

export type AddressInput = Omit<Address, 'id' | 'isDefault'> & { isDefault?: boolean };

export async function apiAddAddress(input: AddressInput): Promise<{ user: User; addresses: Address[] }> {
  return request('/auth/addresses', { method: 'POST', body: JSON.stringify(input) });
}

export async function apiUpdateAddress(
  id: string,
  input: Partial<AddressInput>
): Promise<{ user: User; addresses: Address[] }> {
  return request(`/auth/addresses/${id}`, { method: 'PATCH', body: JSON.stringify(input) });
}

export async function apiDeleteAddress(id: string): Promise<{ user: User; addresses: Address[] }> {
  return request(`/auth/addresses/${id}`, { method: 'DELETE' });
}

export async function apiOrderHistory(): Promise<Order[]> {
  const { data } = await request<{ data: Order[] }>('/auth/orders');
  return data;
}

/** One order of the signed-in customer (used by the tracking page). */
export async function apiOrderDetails(reference: string): Promise<Order> {
  const { data } = await request<{ data: Order }>(`/orders/${encodeURIComponent(reference)}`);
  return data;
}
