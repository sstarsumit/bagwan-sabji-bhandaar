import type { Order } from '../lib/api';

export const card = 'rounded-2xl border border-[var(--leaf-900)]/8 bg-white p-4 shadow-[0_1px_2px_rgba(4,18,10,0.03)]';
export const input =
  'w-full rounded-xl border border-[var(--leaf-900)]/12 bg-white px-3 py-2.5 text-[13px] text-[var(--leaf-900)] outline-none transition focus:border-[var(--leaf-500)] disabled:opacity-50';
export const label = 'block text-[11px] font-semibold uppercase tracking-wider text-[var(--ink)]/45';
export const btnPrimary =
  'rounded-full bg-[var(--leaf-900)] px-4 py-2.5 text-[13px] font-semibold text-white transition hover:bg-[var(--leaf-700)] disabled:opacity-50';
export const btnLime =
  'rounded-full bg-[var(--lime)] px-4 py-2.5 text-[13px] font-bold text-[var(--leaf-900)] transition hover:bg-[#d6ff6f] disabled:opacity-50';
export const btnGhost =
  'rounded-full border border-[var(--leaf-900)]/12 bg-white px-4 py-2 text-[12px] font-semibold text-[var(--leaf-900)] transition hover:bg-[var(--cream)] disabled:opacity-50';
export const btnDanger =
  'rounded-full border border-red-200 bg-white px-4 py-2 text-[12px] font-semibold text-red-600 transition hover:bg-red-50 disabled:opacity-50';
export const sectionTitle = 'font-display text-2xl font-black text-[var(--leaf-900)]';

export const money = (value: number) => `₹${Number(value || 0).toFixed(Number.isInteger(value) ? 0 : 2)}`;

export function formatDateTime(value?: string | null) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
}

export const STATUS_LABEL: Record<string, string> = {
  NEW: 'New',
  ACCEPTED: 'Accepted',
  PACKING: 'Packing',
  READY: 'Ready',
  OUT_FOR_DELIVERY: 'Out for delivery',
  DELIVERED: 'Delivered',
  CANCELLED: 'Cancelled',
  REJECTED: 'Rejected'
};

export const STATUS_TONE: Record<string, string> = {
  NEW: 'bg-amber-100 text-amber-800',
  ACCEPTED: 'bg-sky-100 text-sky-800',
  PACKING: 'bg-indigo-100 text-indigo-800',
  READY: 'bg-violet-100 text-violet-800',
  OUT_FOR_DELIVERY: 'bg-blue-100 text-blue-800',
  DELIVERED: 'bg-emerald-100 text-emerald-800',
  CANCELLED: 'bg-red-100 text-red-700',
  REJECTED: 'bg-red-100 text-red-700'
};

export const NEXT_ACTION: Record<string, { status: string; label: string }> = {
  NEW: { status: 'ACCEPTED', label: 'Accept order' },
  ACCEPTED: { status: 'PACKING', label: 'Start packing' },
  PACKING: { status: 'READY', label: 'Mark ready' },
  READY: { status: 'OUT_FOR_DELIVERY', label: 'Out for delivery' },
  OUT_FOR_DELIVERY: { status: 'DELIVERED', label: 'Mark delivered' }
};

export const saleTypeLabel = (order: Pick<Order, 'items'>) =>
  order.items.some(i => i.saleType === 'piece') ? 'Mixed' : 'Weight';
