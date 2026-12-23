import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { Order } from '../lib/api';
import type { ShopSettings } from '../lib/api';
import { formatQty } from '../lib/quantity';

const money = (value: number) => `₹${Number(value || 0).toFixed(2)}`;

const paymentLabel = (method?: string) => (method === 'upi' ? 'UPI' : 'Cash on Delivery');

function fullAddress(order: Order) {
  const c = order.customer ?? ({} as NonNullable<Order['customer']>);
  return [c.house, c.street, c.locality, c.landmark ? `Near ${c.landmark}` : '', c.city, c.pincode ? `PIN ${c.pincode}` : '']
    .filter(Boolean)
    .join(', ');
}

function formatDateTime(value?: string) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
}

interface InvoiceViewProps {
  order: Order;
  settings: ShopSettings;
  open: boolean;
  onClose: () => void;
  onDownload?: () => Promise<void> | void;
  onSendWhatsApp?: () => Promise<void> | void;
  whatsappNote?: string | null;
}

/** Printable invoice preview used by customer order history and the admin panel. */
export default function InvoiceView({
  order,
  settings,
  open,
  onClose,
  onDownload,
  onSendWhatsApp,
  whatsappNote
}: InvoiceViewProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async (fn?: () => Promise<void> | void) => {
    if (!fn) return;
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            className="no-print fixed inset-0 z-[90] bg-[var(--leaf-900)]/60 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <div className="fixed inset-0 z-[91] grid place-items-center overflow-y-auto p-3 sm:p-6">
            <motion.div
              initial={{ opacity: 0, y: 18, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12 }}
              className="relative w-full max-w-[820px]"
              role="dialog"
              aria-modal="true"
              aria-label={`Invoice ${order.reference}`}
            >
              <div className="no-print mb-3 flex flex-wrap items-center justify-end gap-2">
                {onSendWhatsApp && (
                  <button
                    type="button"
                    onClick={() => run(onSendWhatsApp)}
                    disabled={busy}
                    className="rounded-full border border-white/20 bg-white/10 px-4 py-2 text-[12px] font-semibold text-white backdrop-blur transition hover:bg-white/20 disabled:opacity-50"
                  >
                    Send on WhatsApp
                  </button>
                )}
                {onDownload && (
                  <button
                    type="button"
                    onClick={() => run(onDownload)}
                    disabled={busy}
                    className="rounded-full border border-white/20 bg-white/10 px-4 py-2 text-[12px] font-semibold text-white backdrop-blur transition hover:bg-white/20 disabled:opacity-50"
                  >
                    Download PDF
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="rounded-full bg-[var(--lime)] px-4 py-2 text-[12px] font-bold text-[var(--leaf-900)] transition hover:bg-[#d6ff6f]"
                >
                  Print invoice
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-full border border-white/20 bg-white/10 px-4 py-2 text-[12px] font-semibold text-white backdrop-blur transition hover:bg-white/20"
                >
                  Close
                </button>
              </div>

              {(error || whatsappNote) && (
                <p className="no-print mb-3 rounded-xl bg-white px-3 py-2 text-[12px] text-[var(--ink)]/70">
                  {error || whatsappNote}
                </p>
              )}

              <div className="invoice-print overflow-hidden rounded-2xl bg-white shadow-2xl">
                <div className="flex flex-wrap items-start justify-between gap-4 bg-[var(--leaf-900)] px-6 py-6 text-white sm:px-8">
                  <div className="flex items-start gap-3">
                    <img
                      src={settings.logo || '/brand/logo.webp'}
                      alt="Logo"
                      className="h-14 w-14 rounded-xl bg-white object-contain p-1"
                    />
                    <div>
                      <h3 className="font-display text-lg font-black leading-tight">{settings.shopName}</h3>
                      <p className="mt-1 max-w-[280px] text-[11px] leading-relaxed text-white/55">
                        {settings.address}
                        {settings.city ? `, ${settings.city}` : ''}
                      </p>
                      <p className="mt-1 text-[11px] text-white/55">
                        Phone: {settings.phone} · WhatsApp: {settings.whatsappNumber}
                      </p>
                    </div>
                  </div>
                  <div className="text-right text-[11px] leading-relaxed text-white/65">
                    <p className="font-display text-lg font-black tracking-wide text-[var(--lime)]">INVOICE</p>
                    <p className="font-semibold text-white">{order.invoiceNumber || `INV-${order.reference}`}</p>
                    <p>Order ID: {order.reference}</p>
                    <p>{formatDateTime(order.createdAt)}</p>
                  </div>
                </div>

                <div className="px-6 py-6 sm:px-8">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="rounded-xl border border-[var(--leaf-900)]/10 p-4 text-[12px] leading-relaxed">
                      <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--leaf-500)]">Billed to</p>
                      <p className="mt-1 text-[13px] font-bold text-[var(--leaf-900)]">{order.customer?.name}</p>
                      <p className="text-[var(--ink)]/60">{order.customer?.phone}</p>
                      <p className="mt-1 text-[var(--ink)]/60">{fullAddress(order) || '—'}</p>
                    </div>
                    <div className="rounded-xl border border-[var(--leaf-900)]/10 p-4 text-[12px] leading-relaxed">
                      <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--leaf-500)]">Payment &amp; delivery</p>
                      <p className="mt-1 text-[var(--ink)]/60">
                        Payment method: <strong className="text-[var(--leaf-900)]">{paymentLabel(order.paymentMethod)}</strong>
                      </p>
                      <p className="text-[var(--ink)]/60">
                        Payment status: <strong className="text-[var(--leaf-900)]">{(order.paymentStatus || 'pending').toUpperCase()}</strong>
                      </p>
                      <p className="text-[var(--ink)]/60">
                        Order status: <strong className="text-[var(--leaf-900)]">{order.status.replace(/_/g, ' ')}</strong>
                      </p>
                      <p className="text-[var(--ink)]/60">Slot: {order.slot}</p>
                    </div>
                  </div>

                  <div className="mt-5 overflow-x-auto">
                    <table className="w-full min-w-[520px] border-collapse text-[12px]">
                      <thead>
                        <tr className="border-b-2 border-[var(--leaf-900)] text-left text-[10px] uppercase tracking-wider text-[var(--ink)]/50">
                          <th className="py-2 pr-2 font-bold">#</th>
                          <th className="py-2 pr-2 font-bold">Product</th>
                          <th className="py-2 pr-2 font-bold">Quantity</th>
                          <th className="py-2 pr-2 font-bold">Unit price</th>
                          <th className="py-2 text-right font-bold">Subtotal</th>
                        </tr>
                      </thead>
                      <tbody>
                        {order.items.map((item, index) => (
                          <tr key={`${item.productId}-${index}`} className="border-b border-[var(--leaf-900)]/8">
                            <td className="py-2.5 pr-2 text-[var(--ink)]/45">{index + 1}</td>
                            <td className="py-2.5 pr-2 font-semibold text-[var(--leaf-900)]">{item.name}</td>
                            <td className="py-2.5 pr-2 text-[var(--ink)]/65">{formatQty(item, item.quantity)}</td>
                            <td className="py-2.5 pr-2 text-[var(--ink)]/65">
                              {money(item.unitPrice)} / {item.unit === 'bunch' ? 'bunch' : item.saleType === 'piece' ? 'piece' : 'kg'}
                            </td>
                            <td className="py-2.5 text-right font-semibold text-[var(--leaf-900)]">{money(item.lineTotal)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="ml-auto mt-4 w-full max-w-[300px] text-[12px]">
                    <div className="flex justify-between py-1 text-[var(--ink)]/60">
                      <span>Subtotal</span>
                      <span>{money(order.subtotal)}</span>
                    </div>
                    <div className="flex justify-between py-1 text-[var(--ink)]/60">
                      <span>Discount{order.couponCode ? ` (${order.couponCode})` : ''}</span>
                      <span>− {money(order.discount)}</span>
                    </div>
                    <div className="flex justify-between py-1 text-[var(--ink)]/60">
                      <span>Delivery charges</span>
                      <span>{order.deliveryFee > 0 ? money(order.deliveryFee) : 'FREE'}</span>
                    </div>
                    <div className="mt-1 flex justify-between border-t-2 border-[var(--leaf-900)] pt-2 text-[15px] font-black text-[var(--leaf-900)]">
                      <span>Grand total</span>
                      <span>{money(order.total)}</span>
                    </div>
                  </div>

                  {order.instructions && (
                    <p className="mt-4 text-[11px] text-[var(--ink)]/55">
                      <strong className="text-[var(--leaf-900)]">Customer instructions:</strong> {order.instructions}
                    </p>
                  )}

                  <div className="mt-5 flex flex-wrap justify-between gap-2 border-t border-dashed border-[var(--leaf-900)]/15 pt-3 text-[11px] text-[var(--ink)]/45">
                    <span>Thank you for shopping fresh with {settings.shopName}.</span>
                    <span>Prices are locked at the time of order.</span>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </>
      )}
    </AnimatePresence>
  );
}
