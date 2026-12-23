import { useCallback, useEffect, useState } from 'react';
import {
  DEFAULT_SHOP_SETTINGS,
  apiOrderDetails,
  fetchShopSettings,
  type Order,
  type ShopSettings
} from '../lib/api';
import { readToken } from '../lib/api';
import { useAuth } from '../store/auth';
import MapView from '../components/MapView';
import { formatCoords, googleMapsUrl, hasCoords, isFreshLocation, timeAgo } from '../lib/geo';

const STEPS: { key: string; label: string; text: string }[] = [
  { key: 'NEW', label: 'Order placed', text: 'We received your order.' },
  { key: 'ACCEPTED', label: 'Order accepted', text: 'The shop accepted your order.' },
  { key: 'PACKING', label: 'Order being packed', text: 'We are packing your vegetables.' },
  { key: 'READY', label: 'Ready for pickup', text: 'Your order is packed and ready.' },
  { key: 'OUT_FOR_DELIVERY', label: 'Out for delivery', text: 'Your order is on the way to you.' },
  { key: 'DELIVERED', label: 'Delivered', text: 'Your order is delivered. Enjoy your fresh vegetables!' }
];

const CLOSED = ['DELIVERED', 'CANCELLED', 'REJECTED'];

function formatWhen(value?: string) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
}

function money(value: number) {
  return `₹${Number(value || 0).toFixed(Number.isInteger(value) ? 0 : 2)}`;
}

function stepTime(order: Order, key: string): string {
  const history = order.statusHistory ?? [];
  for (let i = history.length - 1; i >= 0; i -= 1) {
    if (history[i].status === key) return history[i].at;
  }
  return '';
}

export default function OrderTrackPage({ reference }: { reference: string }) {
  const { ready, user } = useAuth();
  const [order, setOrder] = useState<Order | null>(null);
  const [settings, setSettings] = useState<ShopSettings>(DEFAULT_SHOP_SETTINGS);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchShopSettings().then(setSettings).catch(() => {});
  }, []);

  const load = useCallback(async () => {
    if (!readToken()) {
      setOrder(null);
      setError('Please sign in on the shop page to see your order status.');
      setLoading(false);
      return;
    }
    try {
      const data = await apiOrderDetails(reference);
      setOrder(data);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load this order.');
    } finally {
      setLoading(false);
    }
  }, [reference]);

  useEffect(() => {
    if (!ready) return;
    load();
  }, [ready, load, user]);

  // Refresh while the order is still moving (faster while the rider is on the way).
  useEffect(() => {
    if (!order || CLOSED.includes(String(order.status))) return;
    const timer = window.setInterval(load, String(order.status) === 'OUT_FOR_DELIVERY' ? 15000 : 30000);
    return () => window.clearInterval(timer);
  }, [order, load]);

  const status = String(order?.status ?? '');
  const cancelled = status === 'CANCELLED' || status === 'REJECTED';
  const currentIndex = STEPS.findIndex(step => step.key === status);
  const whatsappNumber = String(settings.whatsappNumber || settings.phone || '917610949115').replace(/\D/g, '');
  const helpText = order
    ? `Hello ${settings.shopName}, I need help with my order ${order.reference}.`
    : `Hello ${settings.shopName}, I need help with my order.`;
  const helpLink = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(helpText)}`;

  return (
    <div className="min-h-screen bg-[var(--paper)] px-4 py-6 text-[var(--ink)] sm:px-6">
      <div className="mx-auto w-full max-w-[560px]">
        <header className="flex items-center justify-between gap-3">
          <a href="#/" className="flex min-w-0 items-center gap-2.5">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-white p-1 ring-1 ring-[var(--leaf-900)]/8">
              <img src="/brand/logo.webp" alt="Bagwan Sabji Bhandaar" className="h-full w-full object-contain" />
            </span>
            <span className="min-w-0">
              <span className="font-display block truncate text-[15px] font-bold text-[var(--leaf-900)]">
                Bagwan Sabji Bhandaar
              </span>
              <span className="block text-[10px] font-semibold uppercase tracking-wider text-[var(--leaf-500)]">
                Order tracking
              </span>
            </span>
          </a>
          <a
            href="#/"
            className="shrink-0 rounded-full border border-[var(--leaf-900)]/12 bg-white px-3.5 py-2 text-[12px] font-semibold text-[var(--leaf-900)]"
          >
            ← Shop
          </a>
        </header>

        <div className="mt-5 rounded-3xl border border-[var(--leaf-900)]/8 bg-white p-4 shadow-[0_18px_40px_-30px_rgba(4,18,10,0.4)] sm:p-5">
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--leaf-600)]">Order</p>
          <h1 className="font-display mt-0.5 break-all text-2xl font-black text-[var(--leaf-900)]">{reference}</h1>

          {loading ? (
            <p className="mt-4 text-sm text-[var(--ink)]/50">Loading your order…</p>
          ) : error ? (
            <div className="mt-4 space-y-2">
              <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-[12.5px] text-red-700">
                {error}
              </p>
              <a
                href="#/"
                className="inline-flex min-h-[44px] items-center rounded-full bg-[var(--leaf-900)] px-5 py-2.5 text-[13px] font-semibold text-[var(--lime)]"
              >
                Go to shop
              </a>
            </div>
          ) : order ? (
            <>
              {cancelled ? (
                <div className="mt-4 rounded-2xl bg-red-50 px-3.5 py-3">
                  <p className="text-[13px] font-bold text-red-700">
                    {status === 'REJECTED' ? 'Order not accepted' : 'Order cancelled'}
                  </p>
                  <p className="mt-1 text-[12px] leading-relaxed text-red-700/85">
                    {order.statusReason ? `Reason: ${order.statusReason}` : 'Please contact the shop for details.'}
                  </p>
                </div>
              ) : (
                <p className="mt-3 inline-flex rounded-full bg-[var(--cream)] px-3 py-1 text-[12px] font-bold text-[var(--leaf-900)]">
                  {STEPS[currentIndex]?.label ?? status}
                </p>
              )}

              {!cancelled && (
                <ol className="mt-5 space-y-0">
                  {STEPS.map((step, index) => {
                    const done = currentIndex >= index;
                    const active = currentIndex === index;
                    const at = stepTime(order, step.key);
                    const last = index === STEPS.length - 1;
                    return (
                      <li key={step.key} className="flex gap-3">
                        <div className="flex flex-col items-center">
                          <span
                            className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-[12px] font-bold ${
                              done
                                ? 'bg-[var(--leaf-900)] text-[var(--lime)]'
                                : 'bg-[var(--cream)] text-[var(--ink)]/35'
                            } ${active ? 'ring-4 ring-[var(--leaf-500)]/20' : ''}`}
                          >
                            {done ? '✓' : index + 1}
                          </span>
                          {!last && (
                            <span className={`my-0.5 w-[2px] flex-1 ${done ? 'bg-[var(--leaf-600)]/50' : 'bg-[var(--leaf-900)]/10'}`} />
                          )}
                        </div>
                        <div className={`min-w-0 flex-1 ${last ? 'pb-1' : 'pb-4'}`}>
                          <p
                            className={`text-[13.5px] font-bold leading-tight ${
                              done ? 'text-[var(--leaf-900)]' : 'text-[var(--ink)]/40'
                            }`}
                          >
                            {step.label}
                          </p>
                          <p className={`mt-0.5 text-[11.5px] leading-snug ${done ? 'text-[var(--ink)]/55' : 'text-[var(--ink)]/30'}`}>
                            {step.text}
                          </p>
                          {done && at && <p className="mt-0.5 text-[10.5px] text-[var(--ink)]/40">{formatWhen(at)}</p>}
                        </div>
                      </li>
                    );
                  })}
                </ol>
              )}

              {status === 'OUT_FOR_DELIVERY' && (
                <div className="mt-3 rounded-2xl bg-emerald-50 px-3.5 py-3 text-[12px] leading-relaxed text-emerald-900">
                  🛵 Your order is out for delivery.
                  {order.deliveryPersonName ? ` Delivery partner: ${order.deliveryPersonName}` : ''}
                  {order.deliveryPersonPhone ? ` · ${order.deliveryPersonPhone}` : ''}
                </div>
              )}

              {status === 'OUT_FOR_DELIVERY' &&
                order.deliveryPersonLocation &&
                hasCoords(order.deliveryPersonLocation.latitude, order.deliveryPersonLocation.longitude) &&
                (() => {
                  const loc = order.deliveryPersonLocation!;
                  const fresh = isFreshLocation(loc.lastLocationAt);
                  const yourPin =
                    order.customer && hasCoords(order.customer.latitude ?? null, order.customer.longitude ?? null)
                      ? {
                          latitude: Number(order.customer.latitude),
                          longitude: Number(order.customer.longitude),
                          label: 'Your address'
                        }
                      : null;
                  return (
                    <div className="mt-3 rounded-2xl border border-[var(--leaf-900)]/10 bg-white p-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-[12px] font-bold text-[var(--leaf-900)]">
                          🛵 {order.deliveryPersonName || 'Delivery partner'} live location
                        </p>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                            fresh ? 'bg-emerald-100 text-emerald-800' : 'bg-[var(--cream)] text-[var(--ink)]/55'
                          }`}
                        >
                          {fresh ? '● Live' : `Last seen ${timeAgo(loc.lastLocationAt)}`}
                        </span>
                      </div>
                      <MapView
                        latitude={loc.latitude}
                        longitude={loc.longitude}
                        destination={yourPin}
                        zoom={16}
                        height={200}
                        className="mt-2"
                        label="Delivery partner live location and your address"
                      />
                      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                        <span className="text-[var(--ink)]/55">📍 {formatCoords(loc.latitude, loc.longitude)}</span>
                        <a
                          href={googleMapsUrl(loc.latitude, loc.longitude)}
                          target="_blank"
                          rel="noreferrer"
                          className="font-semibold text-[var(--leaf-600)] underline underline-offset-2"
                        >
                          Open in Google Maps
                        </a>
                      </div>
                      <p className="mt-2 text-[10.5px] leading-snug text-[var(--ink)]/45">
                        The green pin is the delivery partner. The red pin is your address. Location comes from the delivery
                        partner's phone. It updates every few seconds while they are on the way.
                      </p>
                    </div>
                  );
                })()}

              <dl className="mt-4 space-y-2 rounded-2xl border border-[var(--leaf-900)]/8 bg-[var(--paper)] p-3.5 text-[12.5px]">
                <div className="flex justify-between gap-3">
                  <dt className="text-[var(--ink)]/55">Total</dt>
                  <dd className="font-bold text-[var(--leaf-900)]">{money(order.total)}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-[var(--ink)]/55">Payment</dt>
                  <dd className="text-right font-semibold text-[var(--leaf-900)]">
                    {order.paymentMethod === 'upi' ? 'UPI' : 'Cash on Delivery'} · {order.paymentStatus ?? 'pending'}
                  </dd>
                </div>
                {order.customer?.address && (
                  <div className="flex justify-between gap-3">
                    <dt className="shrink-0 text-[var(--ink)]/55">Deliver to</dt>
                    <dd className="text-right leading-snug text-[var(--leaf-900)]">{order.customer.address}</dd>
                  </div>
                )}
                <div className="border-t border-[var(--leaf-900)]/8 pt-2">
                  {order.items.map(item => (
                    <p key={item.productId} className="break-words text-[var(--ink)]/65">
                      {item.name} · {item.quantity}
                      {item.saleType === 'piece' ? ' pcs' : ' g'}
                    </p>
                  ))}
                </div>
              </dl>

              <a
                href={helpLink}
                target="_blank"
                rel="noreferrer"
                className="mt-4 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-[#25D366] py-3 text-[13px] font-bold text-white transition hover:bg-[#1fb959]"
              >
                💬 WhatsApp the shop for delivery help
              </a>
              <div className="mt-2.5 flex gap-2">
                <button
                  type="button"
                  onClick={load}
                  className="min-h-[44px] flex-1 rounded-full border border-[var(--leaf-900)]/15 py-2.5 text-[12.5px] font-semibold text-[var(--leaf-900)]"
                >
                  Refresh status
                </button>
                {settings.phone && (
                  <a
                    href={`tel:${settings.phone}`}
                    className="flex min-h-[44px] flex-1 items-center justify-center rounded-full border border-[var(--leaf-900)]/15 py-2.5 text-[12.5px] font-semibold text-[var(--leaf-900)]"
                  >
                    📞 Call shop
                  </a>
                )}
              </div>
              <p className="mt-3 text-center text-[10.5px] leading-snug text-[var(--ink)]/40">
                Status updates come from the shop. Keep this page open; it refreshes every 30 seconds.
              </p>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
