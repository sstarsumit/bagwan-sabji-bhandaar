import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  assignDeliveryPerson,
  can,
  downloadAdminInvoice,
  getAdminOrder,
  getAdminOrders,
  getAdminSettings,
  getDeliveryBoard,
  sendInvoiceWhatsApp,
  updateOrderStatus,
  updatePaymentStatus,
  type AdminInfo,
  type AdminSettings,
  type DeliveryPerson
} from './adminApi';
import {
  NEXT_ACTION,
  STATUS_LABEL,
  STATUS_TONE,
  btnDanger,
  btnGhost,
  btnLime,
  card,
  formatDateTime,
  input,
  money,
  sectionTitle
} from './ui';
import { formatQty } from '../lib/quantity';
import type { Order } from '../lib/api';
import InvoiceView from '../components/InvoiceView';
import { DEFAULT_SHOP_SETTINGS, type ShopSettings } from '../lib/api';

const FILTERS: { value: string; label: string }[] = [
  { value: '', label: 'All' },
  { value: 'NEW', label: 'New' },
  { value: 'ACCEPTED', label: 'Accepted' },
  { value: 'PACKING', label: 'Packing' },
  { value: 'READY', label: 'Ready' },
  { value: 'OUT_FOR_DELIVERY', label: 'Out for delivery' },
  { value: 'DELIVERED', label: 'Delivered' },
  { value: 'CANCELLED', label: 'Cancelled' },
  { value: 'REJECTED', label: 'Rejected' }
];

export default function Orders({
  admin,
  tick,
  initialRef,
  onNavigate
}: {
  admin: AdminInfo;
  tick: number;
  initialRef: string;
  onNavigate: (section: string, ref?: string) => void;
}) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [transitions, setTransitions] = useState<Record<string, string[]>>({});
  const [filter, setFilter] = useState('');
  const [search, setSearch] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [listLoading, setListLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const [ref, setRef] = useState(initialRef);
  const [detail, setDetail] = useState<Order | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [reasonMode, setReasonMode] = useState<'CANCELLED' | 'REJECTED' | null>(null);
  const [reason, setReason] = useState('');

  const [persons, setPersons] = useState<DeliveryPerson[]>([]);
  const [settings, setSettings] = useState<AdminSettings | ShopSettings>(DEFAULT_SHOP_SETTINGS as AdminSettings);
  const [invoiceOpen, setInvoiceOpen] = useState(false);
  const [whatsappNote, setWhatsappNote] = useState<string | null>(null);

  const canChangeStatus = admin.adminRole === 'delivery_manager' ? true : can(admin, 'orders') || can(admin, '*');
  const canFull = can(admin, 'orders') || can(admin, '*');
  const canInvoice = can(admin, 'invoices') || can(admin, '*');
  const isDeliveryRole = admin.adminRole === 'delivery_manager';

  useEffect(() => {
    setRef(initialRef);
  }, [initialRef]);

  useEffect(() => {
    let alive = true;
    setListLoading(true);
    getAdminOrders({ status: filter || undefined, search: search || undefined })
      .then(res => {
        if (!alive) return;
        setOrders(res.data);
        setTransitions(res.transitions);
        setError(null);
      })
      .catch(err => {
        if (alive) setError(err instanceof Error ? err.message : 'Could not load orders');
      })
      .finally(() => {
        if (alive) setListLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [filter, search, tick]);

  useEffect(() => {
    let alive = true;
    getDeliveryBoard()
      .then(board => {
        if (alive) setPersons(board.persons.filter(p => p.active !== false));
      })
      .catch(() => {});
    getAdminSettings()
      .then(res => {
        if (alive) setSettings(res.data);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const loadDetail = useCallback(async (reference: string) => {
    if (!reference) {
      setDetail(null);
      return;
    }
    setDetailLoading(true);
    try {
      setDetail(await getAdminOrder(reference));
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load order');
    } finally {
      setDetailLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDetail(ref);
  }, [ref, loadDetail, tick]);

  const openOrder = (reference: string) => {
    setRef(reference);
    setReasonMode(null);
    setReason('');
    setWhatsappNote(null);
    setMessage(null);
    // Keep URL in sync so WhatsApp "open order" links work.
    if (window.location.hash !== `#/admin/orders?ref=${encodeURIComponent(reference)}`) {
      window.history.replaceState(null, '', `#/admin/orders?ref=${encodeURIComponent(reference)}`);
    }
    window.setTimeout(() => {
      document.getElementById('order-detail')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
  };

  const run = async (fn: () => Promise<unknown>, okMessage: string, success?: (result: any) => void) => {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const result = await fn();
      setMessage(okMessage);
      success?.(result);
      await loadDetail(ref);
      if (ref) setDetail(prev => (prev ? prev : prev));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed');
    } finally {
      setBusy(false);
    }
  };

  const refreshList = useCallback(() => {
    setSearch(s => s);
    getAdminOrders({ status: filter || undefined, search: search || undefined })
      .then(res => {
        setOrders(res.data);
        setTransitions(res.transitions);
      })
      .catch(() => {});
  }, [filter, search]);

  const changeStatus = (order: Order, status: string, why = '') =>
    run(
      () => updateOrderStatus(order.reference, status, why),
      `${order.reference} → ${STATUS_LABEL[status] ?? status}`,
      result => {
        const note = result?.notification;
        if (note) {
          if (note.status === 'sent') setMessage(`${order.reference} → ${STATUS_LABEL[status] ?? status}. Customer informed on WhatsApp.`);
          else if (note.status === 'skipped') setMessage(`${order.reference} → ${STATUS_LABEL[status] ?? status}. WhatsApp is not configured, so no message was sent.`);
          else setMessage(`${order.reference} → ${STATUS_LABEL[status] ?? status}. WhatsApp message failed: ${note.error || 'unknown error'}`);
        }
        refreshList();
      }
    );

  const submitCancel = (order: Order) => {
    if (!reasonMode) return;
    const clean = reason.trim();
    if (clean.length < 3) {
      setError('Please write a reason (at least 3 characters).');
      return;
    }
    const status = reasonMode;
    setReasonMode(null);
    setReason('');
    changeStatus(order, status, clean);
  };

  const assign = (order: Order, personId: string) => {
    const person = persons.find(p => p._id === personId);
    run(() => assignDeliveryPerson(order.reference, personId), person ? `Assigned to ${person.name}` : 'Delivery person removed', refreshList);
  };

  const setPayment = (order: Order, paymentStatus: string) =>
    run(() => updatePaymentStatus(order.reference, paymentStatus), `Payment marked ${paymentStatus}`, refreshList);

  const sendInvoice = async (order: Order) => {
    setBusy(true);
    setError(null);
    setWhatsappNote(null);
    try {
      const log = await sendInvoiceWhatsApp(order.reference);
      if (log.status === 'sent') setWhatsappNote('Invoice link sent on WhatsApp.');
      else if (log.status === 'skipped') setWhatsappNote(`WhatsApp is not configured. Invoice was not sent. ${log.error || ''}`);
      else setWhatsappNote(`WhatsApp send failed: ${log.error || 'unknown error'}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send invoice');
    } finally {
      setBusy(false);
    }
  };

  const allowedNext = useMemo(() => {
    if (!detail) return [];
    const list = transitions[detail.status] ?? [];
    if (isDeliveryRole) return list.filter(s => ['OUT_FOR_DELIVERY', 'DELIVERED'].includes(s));
    return list;
  }, [detail, transitions, isDeliveryRole]);

  const summary = useMemo(() => {
    const counts: Record<string, number> = {};
    orders.forEach(o => {
      counts[o.status] = (counts[o.status] ?? 0) + 1;
    });
    return counts;
  }, [orders]);

  return (
    <div className="space-y-4">
      <div>
        <h1 className={sectionTitle}>Orders</h1>
        <p className="mt-1 text-[13px] text-[var(--ink)]/50">
          Accept, pack, dispatch and deliver. New orders arrive here live with a sound.
        </p>
      </div>

      {error && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-[12px] text-red-700">{error}</p>}
      {message && <p className="rounded-xl bg-emerald-50 px-3 py-2 text-[12px] text-emerald-800">{message}</p>}

      <div id="order-detail">
        {ref && (
          <div className={`${card} space-y-4`}>
            {detailLoading && !detail ? (
              <p className="text-[13px] text-[var(--ink)]/50">Loading order {ref}…</p>
            ) : !detail ? (
              <p className="text-[13px] text-[var(--ink)]/50">Order {ref} was not found.</p>
            ) : (
              <>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-mono text-[12px] font-bold text-[var(--leaf-600)]">{detail.reference}</p>
                    <h2 className="font-display mt-1 text-xl font-black text-[var(--leaf-900)]">
                      {detail.customer?.name} · {money(detail.total)}
                    </h2>
                    <p className="mt-1 text-[12px] text-[var(--ink)]/50">
                      {formatDateTime(detail.createdAt)} · {detail.slot}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`rounded-full px-2.5 py-1 text-[11px] font-bold uppercase ${STATUS_TONE[detail.status] ?? 'bg-[var(--cream)]'}`}>
                      {STATUS_LABEL[detail.status] ?? detail.status}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setRef('');
                        window.history.replaceState(null, '', '#/admin/orders');
                      }}
                      className={btnGhost}
                    >
                      Close
                    </button>
                  </div>
                </div>

                <div className="grid gap-3 md:grid-cols-2">
                  <div className="rounded-xl bg-[var(--cream)] p-3.5 text-[12px] leading-relaxed">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--leaf-500)]">Customer</p>
                    <p className="mt-1 text-[13px] font-bold text-[var(--leaf-900)]">{detail.customer?.name}</p>
                    <p>
                      📞{' '}
                      <a href={`tel:+91${detail.customer?.phone}`} className="font-semibold text-[var(--leaf-700)] underline">
                        {detail.customer?.phone}
                      </a>{' '}
                      ·{' '}
                      <a
                        href={`https://wa.me/91${detail.customer?.phone}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-semibold text-[var(--leaf-600)] underline"
                      >
                        WhatsApp
                      </a>
                    </p>
                    <p className="mt-1 text-[var(--ink)]/60">{detail.customer?.address}</p>
                    {detail.instructions && (
                      <p className="mt-2 rounded-lg bg-white px-2.5 py-1.5 text-[var(--ink)]/70">
                        <strong>Note:</strong> {detail.instructions}
                      </p>
                    )}
                  </div>
                  <div className="rounded-xl bg-[var(--cream)] p-3.5 text-[12px] leading-relaxed">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--leaf-500)]">Payment</p>
                    <p className="mt-1 text-[var(--ink)]/70">
                      Method: <strong className="text-[var(--leaf-900)]">{detail.paymentMethod === 'upi' ? 'UPI' : 'Cash on Delivery'}</strong>
                    </p>
                    <div className="mt-1.5 flex items-center gap-2">
                      <span className="text-[var(--ink)]/60">Status:</span>
                      {canFull ? (
                        <select
                          className={`${input} !w-auto !py-1.5`}
                          value={detail.paymentStatus || 'pending'}
                          disabled={busy}
                          onChange={e => setPayment(detail, e.target.value)}
                          aria-label="Payment status"
                        >
                          <option value="pending">Pending</option>
                          <option value="paid">Paid</option>
                          <option value="failed">Failed</option>
                          <option value="refunded">Refunded</option>
                        </select>
                      ) : (
                        <strong className="text-[var(--leaf-900)]">{(detail.paymentStatus || 'pending').toUpperCase()}</strong>
                      )}
                    </div>
                    {(isDeliveryRole || canFull) && !['DELIVERED', 'CANCELLED', 'REJECTED'].includes(detail.status) && (
                      <div className="mt-2">
                        <span className="text-[var(--ink)]/60">Delivery person:</span>
                        <select
                          className={`${input} mt-1 !py-2`}
                          value={(detail as Order & { deliveryPersonId?: string }).deliveryPersonId || ''}
                          disabled={busy}
                          onChange={e => assign(detail, e.target.value)}
                          aria-label="Assign delivery person"
                        >
                          <option value="">Not assigned</option>
                          {persons.map(p => (
                            <option key={p._id} value={p._id}>
                              {p.name} · {p.phone}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>
                </div>

                <div className="overflow-x-auto rounded-xl border border-[var(--leaf-900)]/8">
                  <table className="w-full min-w-[420px] text-left text-[12px]">
                    <thead>
                      <tr className="border-b border-[var(--leaf-900)]/8 text-[10px] uppercase tracking-wider text-[var(--ink)]/45">
                        <th className="px-3 py-2 font-bold">Item</th>
                        <th className="px-3 py-2 font-bold">Quantity</th>
                        <th className="px-3 py-2 font-bold">Rate</th>
                        <th className="px-3 py-2 text-right font-bold">Amount</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detail.items.map((item, index) => (
                        <tr key={`${item.productId}-${index}`} className="border-b border-[var(--leaf-900)]/6">
                          <td className="px-3 py-2 font-semibold text-[var(--leaf-900)]">{item.name}</td>
                          <td className="px-3 py-2 text-[var(--ink)]/60">{formatQty(item, item.quantity)}</td>
                          <td className="px-3 py-2 text-[var(--ink)]/60">
                            {money(item.unitPrice)}/{item.unit === 'bunch' ? 'bunch' : item.saleType === 'piece' ? 'piece' : 'kg'}
                          </td>
                          <td className="px-3 py-2 text-right font-semibold text-[var(--leaf-900)]">{money(item.lineTotal)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="ml-auto w-full max-w-[300px] space-y-1 text-[12px]">
                  <div className="flex justify-between text-[var(--ink)]/55">
                    <span>Subtotal</span>
                    <span>{money(detail.subtotal)}</span>
                  </div>
                  {detail.discount > 0 && (
                    <div className="flex justify-between text-[var(--ink)]/55">
                      <span>Discount{detail.couponCode ? ` (${detail.couponCode})` : ''}</span>
                      <span>− {money(detail.discount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-[var(--ink)]/55">
                    <span>Delivery</span>
                    <span>{detail.deliveryFee > 0 ? money(detail.deliveryFee) : 'Free'}</span>
                  </div>
                  <div className="flex justify-between border-t border-[var(--leaf-900)]/8 pt-1.5 text-[14px] font-bold text-[var(--leaf-900)]">
                    <span>Total</span>
                    <span>{money(detail.total)}</span>
                  </div>
                </div>

                {/* Action buttons */}
                <div className="space-y-3 border-t border-[var(--leaf-900)]/8 pt-4">
                  {reasonMode ? (
                    <div className="rounded-xl border border-red-200 bg-red-50 p-3">
                      <p className="text-[12px] font-bold text-red-800">
                        {reasonMode === 'CANCELLED' ? 'Cancel this order' : 'Reject this order'} — stock will be added back
                      </p>
                      <textarea
                        className={`${input} mt-2 min-h-[70px]`}
                        placeholder="Reason (required) — e.g. item not fresh, customer asked to cancel"
                        value={reason}
                        onChange={e => setReason(e.target.value)}
                      />
                      <div className="mt-2 flex gap-2">
                        <button type="button" disabled={busy} onClick={() => submitCancel(detail)} className="rounded-full bg-red-600 px-4 py-2 text-[12px] font-semibold text-white disabled:opacity-50">
                          Confirm {reasonMode === 'CANCELLED' ? 'cancel' : 'reject'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setReasonMode(null);
                            setReason('');
                          }}
                          className={btnGhost}
                        >
                          Back
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {canChangeStatus &&
                        allowedNext
                          .filter(s => !['CANCELLED', 'REJECTED'].includes(s))
                          .map(status => {
                            const info = NEXT_ACTION[detail.status];
                            const isNext = info?.status === status;
                            return (
                              <button
                                key={status}
                                type="button"
                                disabled={busy}
                                onClick={() => changeStatus(detail, status)}
                                className={isNext ? btnLime : btnGhost}
                              >
                                {isNext ? info.label : `Mark ${STATUS_LABEL[status] ?? status}`}
                              </button>
                            );
                          })}
                      {canFull && allowedNext.includes('CANCELLED') && (
                        <button type="button" disabled={busy} onClick={() => setReasonMode('CANCELLED')} className={btnDanger}>
                          Cancel order
                        </button>
                      )}
                      {canFull && allowedNext.includes('REJECTED') && (
                        <button type="button" disabled={busy} onClick={() => setReasonMode('REJECTED')} className={btnDanger}>
                          Reject order
                        </button>
                      )}
                      {allowedNext.length === 0 && (
                        <p className="text-[12px] text-[var(--ink)]/45">This order is closed. No more status changes are possible.</p>
                      )}
                    </div>
                  )}

                  <div className="flex flex-wrap gap-2 border-t border-[var(--leaf-900)]/8 pt-3">
                    <button type="button" onClick={() => { setWhatsappNote(null); setInvoiceOpen(true); }} className={btnGhost}>
                      🧾 View invoice
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={async () => {
                        try {
                          await downloadAdminInvoice(detail.reference);
                        } catch (err) {
                          setError(err instanceof Error ? err.message : 'Download failed');
                        }
                      }}
                      className={btnGhost}
                    >
                      ⬇ Download PDF
                    </button>
                    {canInvoice && (
                      <button type="button" disabled={busy} onClick={() => sendInvoice(detail)} className={btnGhost}>
                        📲 Send invoice on WhatsApp
                      </button>
                    )}
                  </div>
                </div>

                {detail.statusReason && (
                  <p className="rounded-xl bg-red-50 px-3 py-2 text-[12px] text-red-700">
                    Reason for {detail.status.toLowerCase()}: {detail.statusReason}
                  </p>
                )}

                {detail.statusHistory && detail.statusHistory.length > 0 && (
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--ink)]/45">Order timeline</p>
                    <ol className="mt-2 space-y-1.5 border-l-2 border-[var(--leaf-900)]/10 pl-3 text-[11px] text-[var(--ink)]/60">
                      {detail.statusHistory.map((entry, index) => (
                        <li key={index}>
                          <strong className="text-[var(--leaf-900)]">{STATUS_LABEL[entry.status] ?? entry.status}</strong> · {formatDateTime(entry.at)}
                          {entry.byName ? ` · by ${entry.byName}` : ''}
                          {entry.note ? ` · ${entry.note}` : ''}
                        </li>
                      ))}
                    </ol>
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </div>

      {/* Filters + search */}
      <div className={`${card} space-y-3`}>
        <div className="flex flex-wrap gap-1.5">
          {FILTERS.map(item => (
            <button
              key={item.value || 'all'}
              type="button"
              onClick={() => setFilter(item.value)}
              className={`rounded-full px-3 py-1.5 text-[11px] font-semibold transition ${
                filter === item.value ? 'bg-[var(--leaf-900)] text-white' : 'bg-[var(--cream)] text-[var(--ink)]/60'
              }`}
            >
              {item.label}
              {item.value && summary[item.value] ? ` (${summary[item.value]})` : ''}
            </button>
          ))}
        </div>
        <form
          className="flex gap-2"
          onSubmit={event => {
            event.preventDefault();
            setSearch(searchInput.trim());
          }}
        >
          <input
            className={input}
            placeholder="Search order ID, customer name or phone…"
            value={searchInput}
            onChange={e => setSearchInput(e.target.value)}
          />
          <button type="submit" className={btnGhost}>
            Search
          </button>
          {search && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setSearchInput('');
              }}
              className={btnGhost}
            >
              Clear
            </button>
          )}
        </form>

        {listLoading && orders.length === 0 ? (
          <p className="text-[13px] text-[var(--ink)]/50">Loading orders…</p>
        ) : orders.length === 0 ? (
          <p className="text-[13px] text-[var(--ink)]/50">No orders match this view.</p>
        ) : (
          <ul className="divide-y divide-[var(--leaf-900)]/6">
            {orders.map(order => (
              <li key={order.reference}>
                <button
                  type="button"
                  onClick={() => openOrder(order.reference)}
                  className={`flex w-full flex-wrap items-center justify-between gap-2 py-3 text-left transition ${
                    ref === order.reference ? 'opacity-100' : 'hover:opacity-80'
                  }`}
                >
                  <span className="min-w-0">
                    <span className="block text-[13px] font-bold text-[var(--leaf-900)]">
                      {order.reference} · {order.customer?.name}
                    </span>
                    <span className="block text-[11px] text-[var(--ink)]/50">
                      {order.customer?.phone} · {formatDateTime(order.createdAt)} · {order.items.length} items
                    </span>
                  </span>
                  <span className="flex shrink-0 items-center gap-2">
                    <span className="text-[13px] font-bold text-[var(--leaf-900)]">{money(order.total)}</span>
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${STATUS_TONE[order.status] ?? 'bg-[var(--cream)]'}`}>
                      {STATUS_LABEL[order.status] ?? order.status}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {detail && invoiceOpen && (
        <InvoiceView
          order={detail}
          settings={settings as ShopSettings}
          open={invoiceOpen}
          onClose={() => setInvoiceOpen(false)}
          onDownload={() => downloadAdminInvoice(detail.reference)}
          onSendWhatsApp={canInvoice ? () => sendInvoice(detail) : undefined}
          whatsappNote={whatsappNote}
        />
      )}
      {detail && (
        <p className="hidden">
          <button type="button" onClick={() => onNavigate('orders', detail.reference)}>open</button>
        </p>
      )}
    </div>
  );
}
