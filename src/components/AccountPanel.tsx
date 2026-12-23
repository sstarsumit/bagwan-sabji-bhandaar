import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  addAddress,
  deleteAddress,
  logout,
  updateAddress,
  updateProfile,
  useAuth
} from '../store/auth';
import {
  apiOrderHistory,
  DEFAULT_SHOP_SETTINGS,
  downloadInvoicePdf,
  type Address,
  type Order,
  type ShopSettings
} from '../lib/api';
import { formatQty } from '../lib/quantity';
import InvoiceView from './InvoiceView';

type Tab = 'profile' | 'addresses' | 'orders';

const STATUS_LABEL: Record<string, string> = {
  NEW: 'New order',
  ACCEPTED: 'Accepted',
  PACKING: 'Packing',
  READY: 'Ready',
  OUT_FOR_DELIVERY: 'Out for delivery',
  DELIVERED: 'Delivered',
  CANCELLED: 'Cancelled',
  REJECTED: 'Rejected'
};

const STATUS_TONE: Record<string, string> = {
  NEW: 'bg-amber-100 text-amber-800',
  ACCEPTED: 'bg-sky-100 text-sky-800',
  PACKING: 'bg-indigo-100 text-indigo-800',
  READY: 'bg-violet-100 text-violet-800',
  OUT_FOR_DELIVERY: 'bg-blue-100 text-blue-800',
  DELIVERED: 'bg-emerald-100 text-emerald-800',
  CANCELLED: 'bg-red-100 text-red-700',
  REJECTED: 'bg-red-100 text-red-700'
};

const EMPTY_ADDRESS = {
  label: 'Home',
  line1: '',
  line2: '',
  city: '',
  pincode: '',
  landmark: '',
  isDefault: false
};

function formatDate(value?: string) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

export default function AccountPanel({
  open,
  onClose,
  onRequireAuth,
  settings = DEFAULT_SHOP_SETTINGS
}: {
  open: boolean;
  onClose: () => void;
  onRequireAuth: () => void;
  settings?: ShopSettings;
}) {
  const { user } = useAuth();
  const [invoiceOrder, setInvoiceOrder] = useState<Order | null>(null);
  const [invoiceError, setInvoiceError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>('profile');
  const [orders, setOrders] = useState<Order[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [ordersError, setOrdersError] = useState<string | null>(null);

  const [profile, setProfile] = useState({ name: '', phone: '' });
  const [profileBusy, setProfileBusy] = useState(false);
  const [profileMsg, setProfileMsg] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [addressForm, setAddressForm] = useState({ ...EMPTY_ADDRESS });
  const [addressBusy, setAddressBusy] = useState(false);
  const [addressError, setAddressError] = useState<string | null>(null);

  useEffect(() => {
    if (user) setProfile({ name: user.name, phone: user.phone ?? '' });
  }, [user]);

  const loadOrders = useCallback(async () => {
    setOrdersLoading(true);
    setOrdersError(null);
    try {
      setOrders(await apiOrderHistory());
    } catch (err) {
      setOrdersError(err instanceof Error ? err.message : 'Could not load your orders');
    } finally {
      setOrdersLoading(false);
    }
  }, []);

  useEffect(() => {
    if (open && user) {
      if (!user.addresses.length) setTab('profile');
      loadOrders();
    }
  }, [open, user, loadOrders]);

  const saveProfile = async (event: React.FormEvent) => {
    event.preventDefault();
    setProfileBusy(true);
    setProfileMsg(null);
    try {
      await updateProfile(profile);
      setProfileMsg('Profile saved');
    } catch (err) {
      setProfileMsg(err instanceof Error ? err.message : 'Could not save profile');
    } finally {
      setProfileBusy(false);
    }
  };

  const startEdit = (address: Address) => {
    setEditingId(address.id);
    setAddressError(null);
    setAddressForm({
      label: address.label,
      line1: address.line1,
      line2: address.line2 ?? '',
      city: address.city,
      pincode: address.pincode,
      landmark: address.landmark ?? '',
      isDefault: address.isDefault
    });
  };

  const resetAddressForm = () => {
    setEditingId(null);
    setAddressForm({ ...EMPTY_ADDRESS });
    setAddressError(null);
  };

  const submitAddress = async (event: React.FormEvent) => {
    event.preventDefault();
    if (addressForm.line1.trim().length < 4) {
      setAddressError('Please enter a complete address');
      return;
    }
    setAddressBusy(true);
    setAddressError(null);
    try {
      if (editingId) {
        await updateAddress(editingId, addressForm);
      } else {
        await addAddress(addressForm);
      }
      resetAddressForm();
      setTab('addresses');
    } catch (err) {
      setAddressError(err instanceof Error ? err.message : 'Could not save the address');
    } finally {
      setAddressBusy(false);
    }
  };

  const removeAddress = async (id: string) => {
    setAddressBusy(true);
    try {
      await deleteAddress(id);
      if (editingId === id) resetAddressForm();
    } catch (err) {
      setAddressError(err instanceof Error ? err.message : 'Could not remove the address');
    } finally {
      setAddressBusy(false);
    }
  };

  const inputClass =
    'w-full rounded-2xl border border-[var(--leaf-900)]/10 bg-white px-3.5 py-2.5 text-[13px] text-[var(--leaf-900)] outline-none transition focus:border-[var(--leaf-500)]';

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            className="fixed inset-0 z-[70] bg-[var(--leaf-900)]/55 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.aside
            className="fixed right-0 top-0 z-[71] flex h-full w-full max-w-[480px] flex-col bg-[var(--paper)]"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 320, damping: 32 }}
            role="dialog"
            aria-modal="true"
            aria-label="Your account"
          >
            <header className="flex items-center justify-between border-b border-[var(--leaf-900)]/8 px-5 py-5">
              <div>
                <p className="text-[10px] uppercase tracking-[0.28em] text-[var(--ink)]/40">Your account</p>
                <h3 className="font-display text-xl font-bold text-[var(--leaf-900)]">
                  {user ? user.name : 'Guest'}
                </h3>
              </div>
              <button
                onClick={onClose}
                className="grid h-9 w-9 place-items-center rounded-full border border-[var(--leaf-900)]/10 bg-white text-[var(--leaf-900)] transition hover:bg-[var(--cream)]"
                aria-label="Close account"
              >
                ✕
              </button>
            </header>

            {!user ? (
              <div className="grid flex-1 place-content-center gap-4 px-8 text-center">
                <span className="text-5xl">🧺</span>
                <h4 className="font-display text-xl font-black text-[var(--leaf-900)]">
                  Sign in to see your account
                </h4>
                <p className="text-[13px] leading-relaxed text-[var(--ink)]/50">
                  Save delivery addresses and keep every order you place with Bagwan Sabji Bhandaar in one place.
                </p>
                <button
                  onClick={() => {
                    onClose();
                    onRequireAuth();
                  }}
                  className="mx-auto mt-1 rounded-full bg-[var(--leaf-900)] px-6 py-3 text-[13px] font-semibold text-white"
                >
                  Sign in / Create account
                </button>
              </div>
            ) : (
              <>
                <div className="flex gap-1 border-b border-[var(--leaf-900)]/8 px-4 py-3">
                  {(
                    [
                      ['profile', 'Profile'],
                      ['addresses', `Addresses${user.addresses.length ? ` (${user.addresses.length})` : ''}`],
                      ['orders', 'Orders']
                    ] as [Tab, string][]
                  ).map(([value, label]) => (
                    <button
                      key={value}
                      onClick={() => setTab(value)}
                      className={`rounded-full px-4 py-2 text-[12px] font-semibold transition ${
                        tab === value
                          ? 'bg-[var(--leaf-900)] text-white'
                          : 'text-[var(--ink)]/50 hover:bg-white'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <div className="flex-1 overflow-y-auto px-5 py-5">
                  {tab === 'profile' && (
                    <form onSubmit={saveProfile} className="space-y-4">
                      <div className="rounded-2xl border border-[var(--leaf-900)]/8 bg-white p-4">
                        <p className="text-[10px] uppercase tracking-[0.22em] text-[var(--ink)]/35">Email</p>
                        <p className="mt-1 text-[14px] font-semibold text-[var(--leaf-900)]">{user.email}</p>
                        {user.createdAt && (
                          <p className="mt-1 text-[11px] text-[var(--ink)]/40">
                            Member since {formatDate(user.createdAt)}
                          </p>
                        )}
                      </div>

                      <label className="block">
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink)]/45">
                          Full name
                        </span>
                        <input
                          className={`${inputClass} mt-1.5`}
                          value={profile.name}
                          onChange={event => setProfile({ ...profile, name: event.target.value })}
                          required
                        />
                      </label>

                      <label className="block">
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink)]/45">
                          Mobile number
                        </span>
                        <input
                          className={`${inputClass} mt-1.5`}
                          value={profile.phone}
                          inputMode="tel"
                          placeholder="For delivery updates"
                          onChange={event => setProfile({ ...profile, phone: event.target.value })}
                        />
                      </label>

                      {profileMsg && (
                        <p className="rounded-xl bg-[var(--leaf-500)]/10 px-3 py-2 text-[12px] text-[var(--leaf-600)]">
                          {profileMsg}
                        </p>
                      )}

                      <div className="flex gap-2">
                        <button
                          type="submit"
                          disabled={profileBusy}
                          className="sheen flex-1 rounded-full bg-[var(--lime)] py-3 text-[13px] font-bold text-[var(--leaf-900)] disabled:opacity-60"
                        >
                          {profileBusy ? 'Saving…' : 'Save profile'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            logout();
                            onClose();
                          }}
                          className="rounded-full border border-[var(--leaf-900)]/12 px-5 py-3 text-[13px] font-semibold text-[var(--ink)]/60 transition hover:border-red-200 hover:text-red-600"
                        >
                          Sign out
                        </button>
                      </div>
                    </form>
                  )}

                  {tab === 'addresses' && (
                    <div className="space-y-4">
                      {user.addresses.length === 0 && editingId === null && (
                        <p className="rounded-2xl bg-white p-4 text-[13px] text-[var(--ink)]/50">
                          No addresses yet. Add one below and we’ll use it for your next order.
                        </p>
                      )}

                      {user.addresses.map(address => (
                        <div
                          key={address.id}
                          className={`rounded-2xl border bg-white p-4 ${
                            address.isDefault ? 'border-[var(--leaf-500)]/40' : 'border-[var(--leaf-900)]/8'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <p className="flex items-center gap-2 text-[13px] font-bold text-[var(--leaf-900)]">
                                {address.label}
                                {address.isDefault && (
                                  <span className="rounded-full bg-[var(--lime)] px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide text-[var(--leaf-900)]">
                                    Default
                                  </span>
                                )}
                              </p>
                              <p className="mt-1 text-[12px] leading-relaxed text-[var(--ink)]/55">
                                {address.line1}
                                {address.line2 ? `, ${address.line2}` : ''}
                                {address.city ? `, ${address.city}` : ''}
                                {address.pincode ? ` — ${address.pincode}` : ''}
                              </p>
                              {address.landmark && (
                                <p className="mt-0.5 text-[11px] text-[var(--ink)]/35">Near {address.landmark}</p>
                              )}
                            </div>
                            <div className="flex shrink-0 gap-1">
                              <button
                                onClick={() => startEdit(address)}
                                className="rounded-full border border-[var(--leaf-900)]/10 px-3 py-1.5 text-[11px] font-semibold text-[var(--ink)]/60 transition hover:text-[var(--leaf-900)]"
                              >
                                Edit
                              </button>
                              <button
                                onClick={() => removeAddress(address.id)}
                                disabled={addressBusy}
                                className="rounded-full border border-[var(--leaf-900)]/10 px-3 py-1.5 text-[11px] font-semibold text-[var(--ink)]/60 transition hover:border-red-200 hover:text-red-600"
                              >
                                Remove
                              </button>
                            </div>
                          </div>
                          {!address.isDefault && (
                            <button
                              onClick={() => updateAddress(address.id, { isDefault: true })}
                              className="mt-3 text-[11px] font-semibold text-[var(--leaf-600)] underline underline-offset-2"
                            >
                              Make default delivery address
                            </button>
                          )}
                        </div>
                      ))}

                      <form onSubmit={submitAddress} className="space-y-2.5 rounded-2xl border border-[var(--leaf-900)]/8 bg-white p-4">
                        <p className="text-[12px] font-bold text-[var(--leaf-900)]">
                          {editingId ? 'Edit address' : 'Add a new address'}
                        </p>
                        <div className="grid grid-cols-2 gap-2.5">
                          <input
                            className={inputClass}
                            placeholder="Label (Home / Work)"
                            value={addressForm.label}
                            onChange={e => setAddressForm({ ...addressForm, label: e.target.value })}
                          />
                          <input
                            className={inputClass}
                            placeholder="Pincode"
                            inputMode="numeric"
                            value={addressForm.pincode}
                            onChange={e => setAddressForm({ ...addressForm, pincode: e.target.value })}
                          />
                        </div>
                        <input
                          className={inputClass}
                          placeholder="House / flat, street"
                          value={addressForm.line1}
                          onChange={e => setAddressForm({ ...addressForm, line1: e.target.value })}
                          required
                        />
                        <input
                          className={inputClass}
                          placeholder="Area / locality"
                          value={addressForm.line2}
                          onChange={e => setAddressForm({ ...addressForm, line2: e.target.value })}
                        />
                        <div className="grid grid-cols-2 gap-2.5">
                          <input
                            className={inputClass}
                            placeholder="City"
                            value={addressForm.city}
                            onChange={e => setAddressForm({ ...addressForm, city: e.target.value })}
                          />
                          <input
                            className={inputClass}
                            placeholder="Landmark"
                            value={addressForm.landmark}
                            onChange={e => setAddressForm({ ...addressForm, landmark: e.target.value })}
                          />
                        </div>

                        <label className="flex items-center gap-2 text-[12px] text-[var(--ink)]/60">
                          <input
                            type="checkbox"
                            checked={addressForm.isDefault}
                            onChange={e => setAddressForm({ ...addressForm, isDefault: e.target.checked })}
                            className="h-4 w-4 accent-[var(--leaf-600)]"
                          />
                          Use as default delivery address
                        </label>

                        {addressError && (
                          <p className="rounded-xl bg-red-50 px-3 py-2 text-[12px] text-red-700">{addressError}</p>
                        )}

                        <div className="flex gap-2 pt-1">
                          <button
                            type="submit"
                            disabled={addressBusy}
                            className="sheen flex-1 rounded-full bg-[var(--leaf-900)] py-2.5 text-[13px] font-semibold text-white disabled:opacity-60"
                          >
                            {addressBusy ? 'Saving…' : editingId ? 'Update address' : 'Save address'}
                          </button>
                          {editingId && (
                            <button
                              type="button"
                              onClick={resetAddressForm}
                              className="rounded-full border border-[var(--leaf-900)]/12 px-4 py-2.5 text-[12px] font-semibold text-[var(--ink)]/60"
                            >
                              Cancel
                            </button>
                          )}
                        </div>
                      </form>
                    </div>
                  )}

                  {tab === 'orders' && (
                    <div className="space-y-3">
                      {ordersLoading && (
                        <p className="text-[13px] text-[var(--ink)]/45">Loading your orders…</p>
                      )}
                      {ordersError && (
                        <p className="rounded-xl bg-red-50 px-3 py-2 text-[12px] text-red-700">{ordersError}</p>
                      )}
                      {!ordersLoading && !ordersError && orders.length === 0 && (
                        <div className="grid place-content-center gap-2 rounded-2xl bg-white py-12 text-center">
                          <span className="text-4xl">🧺</span>
                          <p className="font-display text-[15px] font-bold text-[var(--leaf-900)]">
                            No orders yet
                          </p>
                          <p className="text-[12px] text-[var(--ink)]/45">
                            Your purchases will appear here.
                          </p>
                        </div>
                      )}
                      {orders.map(order => (
                        <article
                          key={order.reference}
                          className="rounded-2xl border border-[var(--leaf-900)]/8 bg-white p-4"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <p className="font-mono text-[11px] font-semibold text-[var(--leaf-600)]">
                                {order.reference}
                              </p>
                              <p className="mt-0.5 text-[11px] text-[var(--ink)]/40">
                                {formatDate(order.createdAt)} · {order.slot}
                              </p>
                            </div>
                            <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide ${STATUS_TONE[order.status] ?? 'bg-[var(--cream)] text-[var(--leaf-600)]'}`}>
                              {STATUS_LABEL[order.status] ?? order.status}
                            </span>
                          </div>

                          <ul className="mt-3 space-y-1.5 border-t border-[var(--leaf-900)]/6 pt-3">
                            {order.items.map(item => (
                              <li key={item.productId} className="flex justify-between text-[12px] text-[var(--ink)]/60">
                                <span className="flex items-center gap-2">
                                  <img
                                    src={`/produce/${item.productId}.jpg`}
                                    alt=""
                                    className="h-5 w-5 rounded-md object-cover"
                                  />
                                  {item.name} · {formatQty(item, item.quantity)}
                                </span>
                                <span className="shrink-0 font-semibold text-[var(--leaf-900)]">₹{item.lineTotal}</span>
                              </li>
                            ))}
                          </ul>

                          <div className="mt-3 space-y-1 border-t border-[var(--leaf-900)]/6 pt-2 text-[12px]">
                            {order.discount > 0 && (
                              <div className="flex justify-between text-[var(--ink)]/50">
                                <span>Discount{order.couponCode ? ` (${order.couponCode})` : ''}</span>
                                <span>− ₹{order.discount}</span>
                              </div>
                            )}
                            <div className="flex justify-between text-[var(--ink)]/50">
                              <span>Delivery</span>
                              <span>{order.deliveryFee > 0 ? `₹${order.deliveryFee}` : 'Free'}</span>
                            </div>
                            <div className="flex justify-between text-[13px]">
                              <span className="font-semibold text-[var(--ink)]/60">Total</span>
                              <span className="font-bold text-[var(--leaf-900)]">₹{order.total}</span>
                            </div>
                          </div>

                          {order.statusReason && (
                            <p className="mt-2 text-[11px] text-red-600">Reason: {order.statusReason}</p>
                          )}

                          {order.customer?.address && (
                            <p className="mt-2 text-[11px] leading-relaxed text-[var(--ink)]/35">
                              Deliver to {order.customer.address}
                            </p>
                          )}

                          <div className="mt-3 flex gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setInvoiceError(null);
                                setInvoiceOrder(order);
                              }}
                              className="rounded-full border border-[var(--leaf-900)]/12 px-3.5 py-1.5 text-[11px] font-semibold text-[var(--leaf-900)] transition hover:bg-[var(--cream)]"
                            >
                              View invoice
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                setInvoiceError(null);
                                try {
                                  await downloadInvoicePdf(order.reference);
                                } catch (err) {
                                  setInvoiceError(err instanceof Error ? err.message : 'Download failed');
                                }
                              }}
                              className="rounded-full border border-[var(--leaf-900)]/12 px-3.5 py-1.5 text-[11px] font-semibold text-[var(--leaf-900)] transition hover:bg-[var(--cream)]"
                            >
                              Download PDF
                            </button>
                          </div>
                        </article>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
          </motion.aside>
        </>
      )}
      {invoiceError && (
        <p className="fixed bottom-4 left-1/2 z-[95] -translate-x-1/2 rounded-full bg-red-600 px-4 py-2 text-[12px] font-semibold text-white shadow-lg">
          {invoiceError}
        </p>
      )}
      {invoiceOrder && (
        <InvoiceView
          order={invoiceOrder}
          settings={settings}
          open={Boolean(invoiceOrder)}
          onClose={() => setInvoiceOrder(null)}
          onDownload={() => downloadInvoicePdf(invoiceOrder.reference)}
        />
      )}
    </AnimatePresence>
  );
}
