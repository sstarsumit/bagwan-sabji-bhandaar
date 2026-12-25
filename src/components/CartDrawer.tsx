import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { Product } from '../data/veggies';
import { cartLines, clearCart, setQuantity, useCart } from '../store/cart';
import { addAddress, defaultAddress, useAuth } from '../store/auth';
import {
  DEFAULT_SHOP_SETTINGS,
  checkDelivery,
  downloadInvoicePdf,
  placeOrder,
  reverseGeocode,
  type DeliveryCheck,
  type Order,
  type ShopSettings
} from '../lib/api';
import { formatCoords, getCurrentCoords, googleMapsUrl, hasCoords } from '../lib/geo';
import { formatQty, lineTotal, maxAllowed } from '../lib/quantity';
import QuantitySelector from './QuantitySelector';
import InvoiceView from './InvoiceView';
import MapView from './MapView';

interface CartDrawerProps {
  open: boolean;
  onClose: () => void;
  products: Product[];
  settings?: ShopSettings;
  onOrderPlaced?: () => void;
  onRequireAuth: () => void;
}

interface FormState {
  name: string;
  phone: string;
  house: string;
  street: string;
  locality: string;
  landmark: string;
  city: string;
  state: string;
  pincode: string;
  latitude: number | null;
  longitude: number | null;
  instructions: string;
  paymentMethod: string;
  couponCode: string;
}

const EMPTY_FORM: FormState = {
  name: '',
  phone: '',
  house: '',
  street: '',
  locality: '',
  landmark: '',
  city: '',
  state: '',
  pincode: '',
  latitude: null,
  longitude: null,
  instructions: '',
  paymentMethod: 'cod',
  couponCode: ''
};

const money = (value: number) => `₹${Number(value || 0).toFixed(Number.isInteger(value) ? 0 : 2)}`;
const onlyDigits = (value: string) => value.replace(/\D/g, '');

function orderWhatsAppLink(order: Order, settings: ShopSettings) {
  const number = onlyDigits(settings.whatsappNumber || settings.phone || '917610949115');
  const c = order.customer;
  const hasLoc = hasCoords(c?.latitude ?? null, c?.longitude ?? null);
  const text = [
    `${settings.shopName} - ORDER ${order.reference}`,
    '',
    `Order ID: ${order.reference}`,
    `Customer: ${c?.name ?? ''}`,
    `Phone: ${c?.phone ?? ''}`,
    '',
    'Delivery Address:',
    c?.address ?? '',
    ...(hasLoc
      ? [
          '',
          'Location:',
          `Latitude: ${c?.latitude}`,
          `Longitude: ${c?.longitude}`,
          '',
          'Google Maps Location:',
          googleMapsUrl(Number(c?.latitude), Number(c?.longitude))
        ]
      : []),
    '',
    'Items:',
    ...order.items.map((item, index) => `${index + 1}. ${item.name} - ${formatQty(item, item.quantity)} = ${money(item.lineTotal)}`),
    '',
    `Total: ${money(order.total)} (${order.paymentMethod === 'upi' ? 'UPI' : 'Cash on Delivery'})`
  ].join('\n');
  return `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
}

const inputClass =
  'w-full rounded-xl border border-[var(--leaf-900)]/10 bg-white px-3 py-2.5 text-[13px] text-[var(--leaf-900)] outline-none transition focus:border-[var(--leaf-500)]';

export default function CartDrawer({
  open,
  onClose,
  products,
  settings = DEFAULT_SHOP_SETTINGS,
  onOrderPlaced,
  onRequireAuth
}: CartDrawerProps) {
  const cart = useCart();
  const { user } = useAuth();
  const [placing, setPlacing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<Order | null>(null);
  const [form, setForm] = useState<FormState>({ ...EMPTY_FORM, paymentMethod: settings.paymentOptions[0] ?? 'cod' });
  const [invoiceOpen, setInvoiceOpen] = useState(false);
  const [addressOpen, setAddressOpen] = useState(false);
  const [addressBusy, setAddressBusy] = useState(false);
  const [addressError, setAddressError] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [geoNote, setGeoNote] = useState<string | null>(null);
  const [deliveryCheck, setDeliveryCheck] = useState<DeliveryCheck | null>(null);
  const [checkingDelivery, setCheckingDelivery] = useState(false);
  const [idempotencyKey, setIdempotencyKey] = useState(() => crypto.randomUUID());

  const byId = useMemo(() => Object.fromEntries(products.map(p => [p.id, p])), [products]);

  const lines = cartLines(cart)
    .map(line => ({ ...line, product: byId[line.productId] }))
    .filter((line): line is typeof line & { product: Product } => Boolean(line.product));

  const subtotal = lines.reduce((sum, line) => sum + lineTotal(line.product, line.quantity), 0);
  const paymentOptions = settings.paymentOptions?.length ? settings.paymentOptions : ['cod'];
  // Delivery fee comes from the server distance check when the shop pin is set.
  const outsideArea = Boolean(deliveryCheck?.shopConfigured && deliveryCheck.withinRadius === false);
  const freeByValue = Number(settings.freeDeliveryAbove || 0) > 0 && subtotal >= Number(settings.freeDeliveryAbove);
  const deliveryFee =
    deliveryCheck?.shopConfigured && deliveryCheck.withinRadius
      ? deliveryCheck.freeDelivery
        ? 0
        : Number(deliveryCheck.deliveryFee ?? settings.deliveryFee ?? 0)
      : subtotal > 0 && !outsideArea && !freeByValue
        ? Number(settings.deliveryFee || 0)
        : 0;
  const total = subtotal + deliveryFee;
  const minOrder = Number(settings.minOrderValue || 0);
  const belowMin = subtotal > 0 && subtotal < minOrder;

  // Prefill the form when the user signs in or the drawer opens.
  useEffect(() => {
    if (!open) return;
    setError(null);
    setForm(prev => {
      if (!user) return prev;
      const address = defaultAddress(user);
      const simpleAddress = Boolean(address?.fullAddress && !address.houseNumber && !address.street && !address.locality);
      return {
        ...prev,
        name: prev.name || user.name || '',
        phone: prev.phone || onlyDigits(user.phone || '').slice(-10),
        house: prev.house || (simpleAddress ? '' : address?.houseNumber || address?.line1 || ''),
        street: prev.street || (simpleAddress ? '' : address?.street || address?.line2 || ''),
        locality: prev.locality || (simpleAddress ? address?.fullAddress || '' : address?.locality || address?.line2 || ''),
        city: prev.city || address?.city || settings.city || '',
        state: prev.state || address?.state || '',
        pincode: prev.pincode || address?.pincode || '',
        landmark: prev.landmark || address?.landmark || '',
        latitude: prev.latitude ?? (hasCoords(address?.latitude ?? null, address?.longitude ?? null) ? address!.latitude! : null),
        longitude: prev.longitude ?? (hasCoords(address?.latitude ?? null, address?.longitude ?? null) ? address!.longitude! : null)
      };
    });
  }, [open, user, settings.city]);

  // Ask the server for delivery eligibility whenever the pin moves.
  useEffect(() => {
    if (!addressOpen) return;
    const lat = form.latitude;
    const lng = form.longitude;
    if (!hasCoords(lat, lng)) {
      setDeliveryCheck(null);
      setCheckingDelivery(false);
      return;
    }
    let cancelled = false;
    setCheckingDelivery(true);
    const timer = window.setTimeout(() => {
      checkDelivery(Number(lat), Number(lng))
        .then(res => {
          if (!cancelled) setDeliveryCheck(res);
        })
        .catch(() => {
          if (!cancelled) setDeliveryCheck(null);
        })
        .finally(() => {
          if (!cancelled) setCheckingDelivery(false);
        });
    }, 350);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [addressOpen, form.latitude, form.longitude]);

  useEffect(() => {
    if (paymentOptions.includes(form.paymentMethod)) return;
    setForm(prev => ({ ...prev, paymentMethod: paymentOptions[0] }));
  }, [paymentOptions, form.paymentMethod]);

  // A new cart needs a new idempotency key.
  useEffect(() => {
    if (lines.length === 0 && !receipt) setIdempotencyKey(crypto.randomUUID());
  }, [lines.length, receipt]);

  const set = (key: keyof FormState) => (value: string) => setForm(prev => ({ ...prev, [key]: value }));

  const addressProblem = (): string | null => {
    if (form.name.trim().length < 2) return 'Please enter your name';
    if (onlyDigits(form.phone).length !== 10) return 'Enter a valid 10-digit mobile number';
    if (form.house.trim().length < 1) return 'House / flat number is required';
    if (form.street.trim().length < 2) return 'Street is required';
    if (form.locality.trim().length < 2) return 'Area / locality is required';
    if (onlyDigits(form.pincode).length !== 6) return 'Enter a valid 6-digit PIN code';
    if (!hasCoords(form.latitude, form.longitude)) {
      return 'Tap "Use My Current Location" or move the map pin to your delivery spot';
    }
    return null;
  };

  const submitOrder = async () => {
    setPlacing(true);
    setError(null);
    setAddressError(null);
    try {
      const { order } = await placeOrder({
        items: lines.map(line => ({ productId: line.productId, quantity: line.quantity })),
        customer: {
          name: form.name.trim(),
          phone: onlyDigits(form.phone),
          house: form.house.trim(),
          street: form.street.trim(),
          locality: form.locality.trim(),
          landmark: form.landmark.trim(),
          city: form.city.trim(),
          state: form.state.trim(),
          pincode: onlyDigits(form.pincode),
          latitude: form.latitude,
          longitude: form.longitude
        },
        instructions: form.instructions.trim(),
        paymentMethod: form.paymentMethod,
        couponCode: form.couponCode.trim() || undefined,
        idempotencyKey
      });
      setAddressOpen(false);
      setReceipt(order);
      clearCart();
      setInvoiceOpen(false);
      setIdempotencyKey(crypto.randomUUID());
      onOrderPlaced?.();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Checkout failed. Please try again.';
      if (addressOpen) setAddressError(message);
      else setError(message);
    } finally {
      setPlacing(false);
    }
  };

  const checkout = async () => {
    if (!user) {
      onRequireAuth();
      return;
    }
    if (lines.length === 0) {
      setError('Your basket is empty');
      return;
    }
    if (belowMin) {
      setError(`Minimum order value is ${money(minOrder)}. Add a few more items.`);
      return;
    }
    // Ask for the delivery address first when it is missing.
    if (addressProblem()) {
      setAddressError(null);
      setAddressOpen(true);
      return;
    }
    if (outsideArea) {
      setAddressError(null);
      setAddressOpen(true);
      return;
    }
    await submitOrder();
  };

  const saveAddressAndOrder = async () => {
    const problem = addressProblem();
    if (problem) {
      setAddressError(problem);
      return;
    }
    if (outsideArea) {
      setAddressError(
        `Outside delivery area. We deliver within ${deliveryCheck?.deliveryRadiusKm ?? settings.deliveryRadiusKm} km of the shop.`
      );
      return;
    }
    setAddressBusy(true);
    setAddressError(null);
    try {
      // Keep the address on the customer account when none is saved yet.
      if (user && user.addresses.length === 0) {
        await addAddress({
          label: 'Home',
          line1: [form.house.trim(), form.street.trim()].filter(Boolean).join(', '),
          line2: form.locality.trim(),
          city: form.city.trim() || settings.city || '',
          state: form.state.trim(),
          pincode: onlyDigits(form.pincode),
          landmark: form.landmark.trim(),
          houseNumber: form.house.trim(),
          street: form.street.trim(),
          locality: form.locality.trim(),
          fullAddress: [form.house.trim(), form.street.trim(), form.locality.trim(), form.landmark.trim(), form.city.trim(), form.state.trim(), onlyDigits(form.pincode)]
            .filter(Boolean)
            .join(', '),
          latitude: form.latitude,
          longitude: form.longitude,
          isDefault: true
        }).catch(() => {});
      }
    } finally {
      setAddressBusy(false);
    }
    await submitOrder();
  };

  const movePin = (lat: number, lng: number) => {
    setGeoError(null);
    setForm(prev => ({ ...prev, latitude: Number(lat.toFixed(6)), longitude: Number(lng.toFixed(6)) }));
  };

  /** Runs only after the customer taps the button. */
  const useMyLocation = async () => {
    setLocating(true);
    setGeoError(null);
    setGeoNote(null);
    try {
      const { latitude, longitude } = await getCurrentCoords();
      setForm(prev => ({ ...prev, latitude, longitude }));
      try {
        const place = await reverseGeocode(latitude, longitude);
        setForm(prev => ({
          ...prev,
          latitude,
          longitude,
          house: prev.house || place.houseNumber || '',
          street: place.street || prev.street,
          locality: place.locality || prev.locality,
          landmark: place.landmark || prev.landmark,
          city: place.city || prev.city,
          state: place.state || prev.state,
          pincode: place.pincode ? onlyDigits(place.pincode).slice(0, 6) : prev.pincode
        }));
        setGeoNote('Address filled from your location. Check it and edit if needed. Drag the map to move the pin to your exact door.');
      } catch (err) {
        setGeoError(err instanceof Error ? err.message : 'Could not find the address. Type it by hand.');
        setGeoNote('Location set. Type your address by hand and drag the map pin if needed.');
      }
    } catch (err) {
      setGeoError(err instanceof Error ? err.message : 'Could not get your location.');
    } finally {
      setLocating(false);
    }
  };

  const closeAll = () => {
    if (placing) return;
    setReceipt(null);
    setError(null);
    setInvoiceOpen(false);
    setAddressOpen(false);
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            className="fixed inset-0 z-[70] bg-[var(--leaf-900)]/55 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={closeAll}
          />
          <motion.aside
            className="fixed right-0 top-0 z-[71] flex h-full w-full max-w-[460px] flex-col bg-[var(--paper)]"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 320, damping: 32 }}
            role="dialog"
            aria-modal="true"
            aria-label="Your basket"
          >
            <header className="flex items-center justify-between border-b border-[var(--leaf-900)]/8 px-5 py-4">
              <div>
                <p className="text-[10px] uppercase tracking-[0.28em] text-[var(--ink)]/40">Your basket</p>
                <h3 className="font-display text-xl font-bold text-[var(--leaf-900)]">
                  {receipt ? 'Order confirmed' : lines.length ? `${lines.length} ${lines.length === 1 ? 'item' : 'items'}` : 'Empty basket'}
                </h3>
              </div>
              <button
                onClick={closeAll}
                className="grid h-9 w-9 place-items-center rounded-full border border-[var(--leaf-900)]/10 bg-white text-[var(--leaf-900)] transition hover:bg-[var(--cream)]"
                aria-label="Close cart"
              >
                ✕
              </button>
            </header>

            <div className="flex-1 overflow-y-auto px-5 py-4">
              {receipt ? (
                <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} className="py-4 text-center">
                  <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-[var(--lime)] text-3xl">✓</div>
                  <h4 className="font-display mt-4 text-2xl font-black text-[var(--leaf-900)]">Order placed</h4>
                  <p className="mt-2 text-sm text-[var(--ink)]/55">
                    Reference <span className="font-semibold text-[var(--leaf-600)]">{receipt.reference}</span>
                  </p>
                  <dl className="mt-5 space-y-2 rounded-2xl border border-[var(--leaf-900)]/8 bg-white p-4 text-left text-[13px]">
                    {receipt.items.map(item => (
                      <div key={item.productId} className="flex justify-between gap-2">
                        <dt className="flex items-center gap-2 text-[var(--ink)]/60">
                          <img src={item.image || `/produce/${item.productId}.jpg`} alt="" className="h-6 w-6 rounded-md object-cover" />
                          {item.name} · {formatQty(item, item.quantity)}
                        </dt>
                        <dd className="shrink-0 font-semibold text-[var(--leaf-900)]">{money(item.lineTotal)}</dd>
                      </div>
                    ))}
                    <div className="flex justify-between border-t border-[var(--leaf-900)]/8 pt-2 text-[var(--ink)]/55">
                      <dt>Subtotal</dt>
                      <dd>{money(receipt.subtotal)}</dd>
                    </div>
                    {receipt.discount > 0 && (
                      <div className="flex justify-between text-[var(--ink)]/55">
                        <dt>Discount{receipt.couponCode ? ` (${receipt.couponCode})` : ''}</dt>
                        <dd>− {money(receipt.discount)}</dd>
                      </div>
                    )}
                    <div className="flex justify-between text-[var(--ink)]/55">
                      <dt>Delivery</dt>
                      <dd>{receipt.deliveryFee > 0 ? money(receipt.deliveryFee) : 'Free'}</dd>
                    </div>
                    <div className="flex justify-between border-t border-[var(--leaf-900)]/8 pt-2 text-[15px] font-bold text-[var(--leaf-900)]">
                      <dt>Total</dt>
                      <dd>{money(receipt.total)}</dd>
                    </div>
                  </dl>
                  <p className="mt-3 text-xs text-[var(--ink)]/45">{receipt.slot}</p>
                  {receipt.userId ? (
                    <p className="mt-1 text-xs text-[var(--ink)]/35">Saved to your order history.</p>
                  ) : (
                    <p className="mt-1 text-xs text-[var(--ink)]/35">You can track this order on WhatsApp.</p>
                  )}
                  <a
                    href={`#/track/${encodeURIComponent(receipt.reference)}`}
                    onClick={closeAll}
                    className="mt-4 flex min-h-[44px] w-full items-center justify-center rounded-full border border-[var(--leaf-900)]/15 py-3 text-[13px] font-semibold text-[var(--leaf-900)] transition hover:bg-[var(--cream)]"
                  >
                    Track order →
                  </a>
                  <a
                    href={orderWhatsAppLink(receipt, settings)}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-4 flex w-full items-center justify-center gap-2 rounded-full bg-[#25D366] py-3 text-sm font-bold text-white transition hover:bg-[#1fb959]"
                  >
                    <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden="true">
                      <path d="M12 2a10 10 0 0 0-8.5 15.3L2 22l4.8-1.4A10 10 0 1 0 12 2Zm0 18a8 8 0 0 1-4.1-1.1l-.3-.2-2.8.8.8-2.7-.2-.3A8 8 0 1 1 12 20Zm4.4-5.9c-.2-.1-1.4-.7-1.6-.8-.2-.1-.4-.1-.5.1l-.7.9c-.1.2-.3.2-.5.1a6.5 6.5 0 0 1-3.2-2.8c-.2-.3 0-.4.1-.6l.4-.5c.1-.2.1-.3 0-.5l-.7-1.7c-.2-.4-.4-.4-.5-.4h-.5a1 1 0 0 0-.7.3 2.9 2.9 0 0 0-.9 2.1 5 5 0 0 0 1.1 2.7 10.7 10.7 0 0 0 4.3 3.8c1.6.6 2.2.7 2.9.6a2.5 2.5 0 0 0 1.6-1.1 2 2 0 0 0 .1-1.1c0-.2-.2-.2-.4-.3Z" />
                    </svg>
                    Send order on WhatsApp for fast delivery
                  </a>
                  <div className="mt-3 flex gap-2">
                    <button
                      onClick={() => setInvoiceOpen(true)}
                      className="flex-1 rounded-full border border-[var(--leaf-900)]/15 py-3 text-[13px] font-semibold text-[var(--leaf-900)]"
                    >
                      View invoice
                    </button>
                    <button
                      onClick={async () => {
                        try {
                          await downloadInvoicePdf(receipt.reference);
                        } catch (err) {
                          setError(err instanceof Error ? err.message : 'Download failed');
                        }
                      }}
                      className="flex-1 rounded-full border border-[var(--leaf-900)]/15 py-3 text-[13px] font-semibold text-[var(--leaf-900)]"
                    >
                      Download PDF
                    </button>
                  </div>
                  {error && <p className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-[12px] text-red-700">{error}</p>}
                  <button
                    onClick={closeAll}
                    className="mt-3 w-full rounded-full bg-[var(--leaf-900)] py-3 text-sm font-semibold text-white"
                  >
                    Keep shopping
                  </button>
                </motion.div>
              ) : lines.length === 0 ? (
                <div className="grid h-full place-content-center gap-3 text-center">
                  <span className="text-5xl">🧺</span>
                  <p className="font-display text-lg font-bold text-[var(--leaf-900)]">Nothing picked yet</p>
                  <p className="text-sm text-[var(--ink)]/45">Add vegetables to see them here.</p>
                </div>
              ) : (
                <div className="space-y-4">
                  <ul className="space-y-3">
                    {lines.map(line => (
                      <motion.li
                        key={line.productId}
                        layout
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0 }}
                        className="rounded-2xl border border-[var(--leaf-900)]/8 bg-white p-3"
                      >
                        <div className="flex items-start gap-3">
                          <img src={line.product.image} alt={line.product.name} className="h-12 w-12 shrink-0 rounded-xl object-cover" />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold text-[var(--leaf-900)]">{line.product.name}</p>
                            <p className="text-[11px] text-[var(--ink)]/45">
                              {formatQty(line.product, line.quantity)} · {money(lineTotal(line.product, line.quantity))}
                            </p>
                          </div>
                          <button
                            onClick={() => setQuantity(line.productId, 0)}
                            className="rounded-full px-2 text-[12px] text-[var(--ink)]/40 underline underline-offset-2 hover:text-red-600"
                            aria-label={`Remove ${line.product.name}`}
                          >
                            Remove
                          </button>
                        </div>
                        <div className="mt-2.5">
                          <QuantitySelector
                            product={line.product}
                            value={line.quantity}
                            compact
                            showPresets={false}
                            onChange={next => setQuantity(line.productId, next, maxAllowed(line.product))}
                          />
                        </div>
                      </motion.li>
                    ))}
                  </ul>

                  {!user && (
                    <p className="rounded-2xl bg-[var(--cream)] px-3.5 py-2.5 text-[12px] text-[var(--ink)]/60">
                      Sign in to place the order and save it to your history.
                    </p>
                  )}

                  {user && (
                    <div className="space-y-2.5 rounded-2xl border border-[var(--leaf-900)]/8 bg-white p-3.5">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--leaf-600)]">Delivery details</p>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <input className={inputClass} placeholder="Full name" value={form.name} onChange={e => set('name')(e.target.value)} />
                        <input
                          className={inputClass}
                          placeholder="10-digit mobile"
                          inputMode="numeric"
                          value={form.phone}
                          onChange={e => set('phone')(onlyDigits(e.target.value).slice(0, 10))}
                        />
                      </div>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <input className={inputClass} placeholder="House / flat no." value={form.house} onChange={e => set('house')(e.target.value)} />
                        <input className={inputClass} placeholder="Street" value={form.street} onChange={e => set('street')(e.target.value)} />
                      </div>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <input className={inputClass} placeholder="Area / locality" value={form.locality} onChange={e => set('locality')(e.target.value)} />
                        <input className={inputClass} placeholder="Landmark (optional)" value={form.landmark} onChange={e => set('landmark')(e.target.value)} />
                      </div>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <input className={inputClass} placeholder="City / village" value={form.city} onChange={e => set('city')(e.target.value)} />
                        <input
                          className={inputClass}
                          placeholder="PIN code"
                          inputMode="numeric"
                          value={form.pincode}
                          onChange={e => set('pincode')(onlyDigits(e.target.value).slice(0, 6))}
                        />
                      </div>
                      <input
                        className={inputClass}
                        placeholder="Instructions for the shop (optional)"
                        value={form.instructions}
                        onChange={e => set('instructions')(e.target.value)}
                      />
                      <div>
                        <p className="mb-1 text-[11px] font-semibold text-[var(--ink)]/50">Payment method</p>
                        <div className="flex gap-2">
                          {paymentOptions.map(option => (
                            <button
                              key={option}
                              type="button"
                              onClick={() => set('paymentMethod')(option)}
                              className={`flex-1 rounded-xl px-3 py-2 text-[12px] font-semibold transition ${
                                form.paymentMethod === option
                                  ? 'bg-[var(--leaf-900)] text-white'
                                  : 'bg-[var(--cream)] text-[var(--ink)]/60'
                              }`}
                            >
                              {option === 'upi' ? 'UPI' : 'Cash on Delivery'}
                            </button>
                          ))}
                        </div>
                        {form.paymentMethod === 'upi' && settings.upiId && (
                          <p className="mt-1.5 text-[11px] text-[var(--ink)]/45">Pay to UPI ID: {settings.upiId}</p>
                        )}
                      </div>
                      <input
                        className={inputClass}
                        placeholder="Coupon code (optional)"
                        value={form.couponCode}
                        onChange={e => set('couponCode')(e.target.value.toUpperCase())}
                      />
                    </div>
                  )}
                </div>
              )}
            </div>

            {!receipt && lines.length > 0 && (
              <footer className="border-t border-[var(--leaf-900)]/8 bg-white px-5 py-4">
                <div className="space-y-1.5 text-sm">
                  <div className="flex justify-between text-[var(--ink)]/55">
                    <span>Subtotal</span>
                    <span>{money(subtotal)}</span>
                  </div>
                  <div className="flex justify-between text-[var(--ink)]/55">
                    <span>Delivery · free on orders of {money(Number(settings.freeDeliveryAbove || 50))}+</span>
                    <span className={deliveryFee === 0 ? 'font-semibold text-[var(--leaf-600)]' : ''}>
                      {deliveryFee === 0 ? 'Free' : money(deliveryFee)}
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-[var(--leaf-900)]/8 pt-2 text-base font-bold text-[var(--leaf-900)]">
                    <span>Total</span>
                    <span>{money(total)}</span>
                  </div>
                </div>

                {Number(settings.freeDeliveryAbove || 0) > 0 && (
                  subtotal >= Number(settings.freeDeliveryAbove) ? (
                    <p className="mt-3 rounded-xl bg-emerald-50 px-3 py-2 text-[12px] font-semibold text-emerald-800">
                      🎉 You get FREE delivery on this order.
                    </p>
                  ) : (
                    <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-[12px] font-semibold text-amber-800">
                      🛵 Please order a minimum of {money(Number(settings.freeDeliveryAbove))} for FREE delivery.
                    </p>
                  )
                )}

                {belowMin && minOrder !== Number(settings.freeDeliveryAbove || 0) && (
                  <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-[12px] text-amber-800">
                    Minimum order is {money(minOrder)}. Add {money(minOrder - subtotal)} more.
                  </p>
                )}
                {error && <p className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-[12px] text-red-700">{error}</p>}

                <button
                  onClick={checkout}
                  disabled={placing || belowMin}
                  className="sheen mt-4 w-full rounded-full bg-[var(--lime)] py-3.5 text-sm font-bold text-[var(--leaf-900)] transition hover:bg-[#d6ff6f] disabled:opacity-50"
                >
                  {placing ? 'Placing order…' : user ? `Place order · ${money(total)}` : 'Sign in to place order'}
                </button>
                <p className="mt-2.5 text-center text-[11px] text-[var(--ink)]/35">
                  Final prices and delivery charges are checked by the shop when you order.
                </p>
              </footer>
            )}
          </motion.aside>

          {addressOpen && (
            <motion.div
              className="fixed inset-0 z-[80] flex items-end justify-center bg-[var(--leaf-900)]/55 p-4 backdrop-blur-sm sm:items-center"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              <motion.div
                initial={{ y: 24, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                className="max-h-[90vh] w-full max-w-[420px] overflow-y-auto rounded-3xl bg-[var(--paper)] p-5 shadow-xl"
                role="dialog"
                aria-modal="true"
                aria-label="Delivery address"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[10px] uppercase tracking-[0.24em] text-[var(--ink)]/40">One more step</p>
                    <h4 className="font-display text-xl font-bold text-[var(--leaf-900)]">Add your delivery address</h4>
                    <p className="mt-1 text-[12px] text-[var(--ink)]/50">Fill your address to place the order.</p>
                  </div>
                  <button
                    onClick={() => setAddressOpen(false)}
                    disabled={placing || addressBusy}
                    className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-[var(--leaf-900)]/10 bg-white text-[var(--leaf-900)] transition hover:bg-[var(--cream)] disabled:opacity-50"
                    aria-label="Close address form"
                  >
                    ✕
                  </button>
                </div>

                <div className="mt-4 space-y-2.5">
                  {/* Location detection + map pin */}
                  <div className="rounded-2xl border border-[var(--leaf-900)]/8 bg-white p-3">
                    <button
                      type="button"
                      onClick={useMyLocation}
                      disabled={locating || placing}
                      className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-[var(--leaf-900)] py-2.5 text-[13px] font-bold text-[var(--lime)] transition hover:bg-[var(--leaf-700)] disabled:opacity-50"
                    >
                      {locating ? 'Finding your location…' : '📍 Use My Current Location'}
                    </button>
                    {geoError && (
                      <p role="alert" className="mt-2 rounded-xl bg-red-50 px-3 py-2 text-[11.5px] leading-snug text-red-700">
                        {geoError}
                      </p>
                    )}
                    {geoNote && !geoError && (
                      <p className="mt-2 text-[11px] leading-snug text-[var(--ink)]/55">{geoNote}</p>
                    )}
                    {hasCoords(form.latitude, form.longitude) ? (
                      <>
                        <MapView
                          latitude={Number(form.latitude)}
                          longitude={Number(form.longitude)}
                          height={150}
                          className="mt-2.5"
                          label="Delivery location map. Drag to move the pin."
                          onChange={movePin}
                        />
                        <p className="mt-1.5 text-[10.5px] leading-snug text-[var(--ink)]/45">
                          Drag the map to move the pin to your exact door. Pin: {formatCoords(Number(form.latitude), Number(form.longitude))}
                        </p>
                        {checkingDelivery ? (
                          <p className="mt-2 text-[11px] text-[var(--ink)]/50">Checking delivery area…</p>
                        ) : deliveryCheck?.shopConfigured ? (
                          deliveryCheck.withinRadius === false ? (
                            <p className="mt-2 rounded-xl bg-red-50 px-3 py-2 text-[11.5px] font-semibold leading-snug text-red-700">
                              Outside Delivery Area · We deliver within {deliveryCheck.deliveryRadiusKm} km of the shop ({deliveryCheck.distanceKm} km away).
                            </p>
                          ) : (
                            <p className="mt-2 rounded-xl bg-emerald-50 px-3 py-2 text-[11.5px] font-semibold leading-snug text-emerald-800">
                              {deliveryCheck.freeDelivery
                                ? 'Free Delivery Available'
                                : `Delivery available · ${money(Number(deliveryCheck.deliveryFee ?? 0))} delivery charge`}
                              {' '}· {deliveryCheck.distanceKm} km from shop
                            </p>
                          )
                        ) : null}
                      </>
                    ) : (
                      <p className="mt-2 text-[11px] leading-snug text-[var(--ink)]/45">
                        Tap the button to detect your location and address. You can also type your address below, then move the map pin.
                      </p>
                    )}
                  </div>

                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <input className={inputClass} placeholder="Full name" value={form.name} onChange={e => set('name')(e.target.value)} />
                    <input
                      className={inputClass}
                      placeholder="10-digit mobile"
                      inputMode="numeric"
                      value={form.phone}
                      onChange={e => set('phone')(onlyDigits(e.target.value).slice(0, 10))}
                    />
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <input className={inputClass} placeholder="House / flat no." value={form.house} onChange={e => set('house')(e.target.value)} />
                    <input className={inputClass} placeholder="Street" value={form.street} onChange={e => set('street')(e.target.value)} />
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <input className={inputClass} placeholder="Area / locality" value={form.locality} onChange={e => set('locality')(e.target.value)} />
                    <input className={inputClass} placeholder="Landmark (optional)" value={form.landmark} onChange={e => set('landmark')(e.target.value)} />
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <input className={inputClass} placeholder="City / village" value={form.city} onChange={e => set('city')(e.target.value)} />
                    <input className={inputClass} placeholder="State" value={form.state} onChange={e => set('state')(e.target.value)} />
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <input
                      className={inputClass}
                      placeholder="PIN code"
                      inputMode="numeric"
                      value={form.pincode}
                      onChange={e => set('pincode')(onlyDigits(e.target.value).slice(0, 6))}
                    />
                  </div>
                  {addressError && (
                    <p className="rounded-xl bg-red-50 px-3 py-2 text-[12px] text-red-700">{addressError}</p>
                  )}
                </div>

                <button
                  onClick={saveAddressAndOrder}
                  disabled={placing || addressBusy || locating || outsideArea}
                  className="sheen mt-4 min-h-[44px] w-full rounded-full bg-[var(--lime)] py-3.5 text-sm font-bold text-[var(--leaf-900)] transition hover:bg-[#d6ff6f] disabled:opacity-50"
                >
                  {placing || addressBusy ? 'Placing order…' : outsideArea ? 'Outside delivery area' : `Save address & place order · ${money(total)}`}
                </button>
              </motion.div>
            </motion.div>
          )}

          {receipt && (
            <InvoiceView
              order={receipt}
              settings={settings}
              open={invoiceOpen}
              onClose={() => setInvoiceOpen(false)}
              onDownload={() => downloadInvoicePdf(receipt.reference)}
            />
          )}
        </>
      )}
    </AnimatePresence>
  );
}
