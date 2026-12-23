import { useCallback, useEffect, useRef, useState } from 'react';
import {
  assignDeliveryPerson,
  createDeliveryPerson,
  deleteDeliveryPerson,
  getDeliveryBoard,
  shareDeliveryPersonLocation,
  stopDeliveryPersonLocation,
  updateDeliveryPerson,
  updateOrderStatus,
  type AdminInfo,
  type DeliveryBoard,
  type DeliveryPerson
} from './adminApi';
import { STATUS_LABEL, STATUS_TONE, btnDanger, btnGhost, btnPrimary, card, formatDateTime, input, label, money, sectionTitle } from './ui';
import { formatQty } from '../lib/quantity';
import { can } from './adminApi';
import type { Order } from '../lib/api';
import MapView from '../components/MapView';
import {
  distanceKm,
  formatCoords,
  googleDirectionsUrl,
  googleMapsUrl,
  googleRouteUrl,
  hasCoords,
  isFreshLocation,
  locationErrorMessage,
  timeAgo
} from '../lib/geo';

const PAYMENT_TONE: Record<string, string> = {
  paid: 'bg-emerald-100 text-emerald-800',
  pending: 'bg-amber-100 text-amber-800',
  failed: 'bg-red-100 text-red-700',
  refunded: 'bg-[var(--cream)] text-[var(--ink)]/60'
};

function paymentMethodLabel(method?: string) {
  return method === 'upi' ? 'UPI' : 'Cash on Delivery';
}

function fullAddress(order: Order) {
  const c = order.customer;
  if (!c) return '';
  return (
    c.address ||
    [c.house, c.street, c.locality, c.landmark ? `Near ${c.landmark}` : '', c.city, c.state, c.pincode]
      .filter(Boolean)
      .join(', ')
  );
}

export default function Deliveries({ admin, tick }: { admin: AdminInfo; tick: number }) {
  const [board, setBoard] = useState<DeliveryBoard | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [personForm, setPersonForm] = useState({ name: '', phone: '' });
  const [busy, setBusy] = useState(false);
  const [mapFor, setMapFor] = useState<string | null>(null);
  const [riderMapFor, setRiderMapFor] = useState<string | null>(null);
  const [sharingId, setSharingId] = useState<string | null>(null);
  const watchRef = useRef<number | null>(null);
  const lastSentRef = useRef(0);

  const stopWatching = useCallback(() => {
    if (watchRef.current !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchRef.current);
    }
    watchRef.current = null;
  }, []);

  useEffect(() => () => stopWatching(), [stopWatching]);

  const copyAddress = async (order: Order) => {
    const text = fullAddress(order);
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setMessage(`Address copied for ${order.reference}`);
    } catch {
      // Clipboard can be blocked; show the address so the owner can copy it by hand.
      window.prompt('Copy the delivery address', text);
    }
  };

  const cancelDelivery = (order: Order) => {
    const reason = window.prompt(`Why is order ${order.reference} cancelled or failed?`, '');
    if (reason === null) return;
    const cleanReason = reason.trim();
    if (cleanReason.length < 3) {
      setError('Add a short reason (at least 3 letters) to cancel or mark failed.');
      return;
    }
    run(() => updateOrderStatus(order.reference, 'CANCELLED', cleanReason), `${order.reference} cancelled`);
  };

  const canManagePersons = can(admin, 'deliveries') && admin.adminRole !== 'delivery_manager' ? true : can(admin, '*') || admin.adminRole === 'delivery_manager';

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setBoard(await getDeliveryBoard());
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load delivery board');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load, tick]);

  const run = async (fn: () => Promise<unknown>, okMessage: string) => {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      await fn();
      setMessage(okMessage);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed');
    } finally {
      setBusy(false);
    }
  };

  const addPerson = (event: React.FormEvent) => {
    event.preventDefault();
    run(async () => {
      await createDeliveryPerson(personForm);
      setPersonForm({ name: '', phone: '' });
    }, 'Delivery person added');
  };

  const persons = board?.persons ?? [];
  const activePersons = persons.filter(p => p.active !== false);

  const startSharing = (person: DeliveryPerson) => {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      setError('This phone does not support location. Open this admin panel on the delivery person\'s phone.');
      return;
    }
    stopWatching();
    setError(null);
    setMessage(null);
    setSharingId(person._id);
    lastSentRef.current = 0;
    watchRef.current = navigator.geolocation.watchPosition(
      position => {
        const now = Date.now();
        if (now - lastSentRef.current < 8000) return;
        lastSentRef.current = now;
        shareDeliveryPersonLocation(person._id, position.coords.latitude, position.coords.longitude)
          .then(() => load())
          .catch(err => setError(err instanceof Error ? err.message : 'Could not send location'));
      },
      err => {
        setError(locationErrorMessage(err));
        stopWatching();
        setSharingId(null);
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 }
    );
  };

  const stopSharing = (person: DeliveryPerson, tellServer = true) => {
    stopWatching();
    setSharingId(null);
    if (tellServer) run(() => stopDeliveryPersonLocation(person._id), `Stopped location sharing for ${person.name}`);
  };

  const assign = (order: Order, personId: string) =>
    run(() => assignDeliveryPerson(order.reference, personId), `Assigned for ${order.reference}`);

  const move = (order: Order, status: string) =>
    run(() => updateOrderStatus(order.reference, status), `${order.reference} marked ${STATUS_LABEL[status] ?? status}`);

  const togglePerson = (person: DeliveryPerson) =>
    run(() => updateDeliveryPerson(person._id, { active: !person.active }), person.active ? 'Marked inactive' : 'Marked active');

  return (
    <div className="space-y-5">
      <div>
        <h1 className={sectionTitle}>Delivery management</h1>
        <p className="mt-1 text-[13px] text-[var(--ink)]/50">
          Assign delivery persons, dispatch orders and mark them delivered. Delivery within 2 km.
        </p>
        <p className="mt-2 rounded-xl bg-[var(--cream)] px-3 py-2 text-[11.5px] leading-relaxed text-[var(--ink)]/60">
          🛵 Live tracking: open this Delivery tab on the delivery person's phone and tap “Share location”. Keep the tab open.
          You will see the rider on the map here and the customer sees it on the tracking page.
        </p>
      </div>

      {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-[12px] text-red-700">{error}</p>}
      {message && <p className="rounded-xl bg-emerald-50 px-3 py-2 text-[12px] text-emerald-800">{message}</p>}

      <div className="grid gap-4 lg:grid-cols-[0.8fr_1.2fr]">
        <div className={card}>
          <h2 className="text-[13px] font-bold text-[var(--leaf-900)]">Delivery persons</h2>
          <ul className="mt-3 space-y-2">
            {persons.length === 0 && <li className="text-[12px] text-[var(--ink)]/45">No delivery persons yet.</li>}
            {persons.map(person => {
              const riderLat = person.lastLatitude ?? null;
              const riderLng = person.lastLongitude ?? null;
              const personLive = hasCoords(riderLat, riderLng);
              const fresh = personLive && isFreshLocation(person.lastLocationAt);
              const personMapKey = `person:${person._id}`;
              const personMapOpen = mapFor === personMapKey;
              const isSharingHere = sharingId === person._id;
              const destOrder = (board?.activeOrders ?? []).find(
                o =>
                  o.status === 'OUT_FOR_DELIVERY' &&
                  (o as Order & { deliveryPersonId?: string }).deliveryPersonId === person._id &&
                  hasCoords(o.customer?.latitude ?? null, o.customer?.longitude ?? null)
              );
              const destPin = destOrder
                ? {
                    latitude: Number(destOrder.customer?.latitude),
                    longitude: Number(destOrder.customer?.longitude),
                    label: 'Customer drop'
                  }
                : null;
              return (
                <li key={person._id} className="rounded-xl bg-[var(--cream)] px-3 py-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-semibold text-[var(--leaf-900)]">
                        {person.name}
                        {person.isDemo && (
                          <span className="ml-2 rounded-full bg-white px-2 py-0.5 text-[9px] font-bold uppercase text-[var(--ink)]/45">Demo</span>
                        )}
                        <span className={`ml-2 rounded-full px-2 py-0.5 text-[9px] font-bold uppercase ${person.active ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-700'}`}>
                          {person.active ? 'Active' : 'Inactive'}
                        </span>
                      </p>
                      <p className="text-[11px] text-[var(--ink)]/50">
                        📞 <a href={`tel:${person.phone}`} className="underline">{person.phone}</a>
                      </p>
                      {personLive ? (
                        <p className="mt-1 text-[11px]">
                          <span className={`font-semibold ${fresh ? 'text-emerald-700' : 'text-[var(--ink)]/45'}`}>
                            {fresh ? '● Live location' : '○ Last location'}
                          </span>{' '}
                          <span className="text-[var(--ink)]/50">
                            {timeAgo(person.lastLocationAt)} · {formatCoords(Number(riderLat), Number(riderLng))}
                          </span>
                        </p>
                      ) : (
                        <p className="mt-1 text-[11px] text-[var(--ink)]/40">📍 No live location yet</p>
                      )}
                    </div>
                    <div className="flex shrink-0 gap-1">
                      <button type="button" disabled={busy} onClick={() => togglePerson(person)} className={btnGhost}>
                        {person.active ? 'Pause' : 'Activate'}
                      </button>
                      {can(admin, '*') && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => run(() => deleteDeliveryPerson(person._id), 'Delivery person removed')}
                          className={btnDanger}
                        >
                          ✕
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {isSharingHere ? (
                      <button type="button" onClick={() => stopSharing(person)} className={btnDanger}>
                        ■ Stop sharing location
                      </button>
                    ) : (
                      <button type="button" disabled={busy} onClick={() => startSharing(person)} className={btnPrimary}>
                        📍 Share location from this phone
                      </button>
                    )}
                    {personLive && (
                      <button
                        type="button"
                        onClick={() => setMapFor(personMapOpen ? null : personMapKey)}
                        className={btnGhost}
                      >
                        {personMapOpen ? 'Hide map' : 'View live map'}
                      </button>
                    )}
                    {personLive && (
                      <a
                        href={googleMapsUrl(Number(riderLat), Number(riderLng))}
                        target="_blank"
                        rel="noreferrer"
                        className={btnGhost}
                      >
                        Open in Google Maps
                      </a>
                    )}
                  </div>
                  {isSharingHere && (
                    <p className="mt-1.5 text-[11px] font-semibold text-emerald-700">
                      ● Sending this phone's location every few seconds… Keep this tab open.
                    </p>
                  )}
                  {personMapOpen && personLive && (
                    <MapView
                      latitude={Number(riderLat)}
                      longitude={Number(riderLng)}
                      destination={destPin}
                      zoom={17}
                      height={190}
                      className="mt-2"
                      label={`Live location of ${person.name}${destOrder ? ' and customer drop point' : ''}`}
                    />
                  )}
                </li>
              );
            })}
          </ul>

          {canManagePersons && (
            <form onSubmit={addPerson} className="mt-4 space-y-2.5 border-t border-[var(--leaf-900)]/8 pt-4">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--leaf-500)]">Add delivery person</p>
              <label className="block">
                <span className={label}>Name</span>
                <input className={`${input} mt-1`} value={personForm.name} onChange={e => setPersonForm({ ...personForm, name: e.target.value })} required />
              </label>
              <label className="block">
                <span className={label}>Phone</span>
                <input
                  className={`${input} mt-1`}
                  inputMode="tel"
                  value={personForm.phone}
                  onChange={e => setPersonForm({ ...personForm, phone: e.target.value })}
                  required
                />
              </label>
              <button type="submit" disabled={busy} className={`${btnPrimary} w-full`}>
                Add person
              </button>
            </form>
          )}
        </div>

        <div className="space-y-4">
          <div className={card}>
            <div className="flex items-center justify-between">
              <h2 className="text-[13px] font-bold text-[var(--leaf-900)]">Active deliveries</h2>
              <span className="text-[11px] text-[var(--ink)]/40">{board?.activeOrders.length ?? 0} orders</span>
            </div>
            {loading && !board ? (
              <p className="mt-3 text-[12px] text-[var(--ink)]/45">Loading…</p>
            ) : (board?.activeOrders.length ?? 0) === 0 ? (
              <p className="mt-3 text-[12px] text-[var(--ink)]/45">No active deliveries right now.</p>
            ) : (
              <ul className="mt-3 space-y-3">
                {board!.activeOrders.map(order => {
                  const lat = order.customer?.latitude;
                  const lng = order.customer?.longitude;
                  const hasLoc = hasCoords(lat ?? null, lng ?? null);
                  const mapOpen = mapFor === order.reference;
                  const addressText = fullAddress(order);
                  return (
                  <li key={order.reference} className="rounded-xl border border-[var(--leaf-900)]/8 p-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-[13px] font-bold text-[var(--leaf-900)]">
                          {order.reference} · {order.customer?.name}
                        </p>
                        <p className="text-[11px] text-[var(--ink)]/50">
                          {order.customer?.phone} · {formatDateTime(order.createdAt)}
                        </p>
                        <p className="mt-1 text-[11px] text-[var(--ink)]/50">
                          {order.items.map(i => `${i.name} ${formatQty(i, i.quantity)}`).join(' · ')}
                        </p>
                      </div>
                      <div className="text-right">
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${STATUS_TONE[order.status] ?? 'bg-[var(--cream)]'}`}>
                          {STATUS_LABEL[order.status] ?? order.status}
                        </span>
                        <p className="mt-1 text-[14px] font-bold text-[var(--leaf-900)]">{money(order.total)}</p>
                        <p className="mt-0.5 text-[10px] text-[var(--ink)]/50">{paymentMethodLabel(order.paymentMethod)}</p>
                        <span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[9px] font-bold uppercase ${PAYMENT_TONE[order.paymentStatus ?? 'pending'] ?? 'bg-[var(--cream)]'}`}>
                          {order.paymentStatus ?? 'pending'}
                        </span>
                      </div>
                    </div>

                    {/* Delivery location snapshot saved with the order */}
                    <div className="mt-3 rounded-xl bg-[var(--cream)]/70 p-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--leaf-600)]">Delivery location</p>
                        <span className="text-[10.5px] font-semibold text-[var(--ink)]/55">
                          {typeof order.distanceKm === 'number' && order.distanceKm > 0 ? `${order.distanceKm} km from shop` : ''}
                        </span>
                      </div>
                      <p className="mt-1 text-[12px] leading-relaxed text-[var(--leaf-900)]">
                        {addressText || 'No address saved.'}
                      </p>
                      {hasLoc ? (
                        <p className="mt-1 text-[10.5px] text-[var(--ink)]/55">
                          📍 {formatCoords(Number(lat), Number(lng))}
                        </p>
                      ) : (
                        <p className="mt-1 text-[10.5px] text-[var(--ink)]/45">
                          Location pin was not saved for this order (old order).
                        </p>
                      )}

                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {hasLoc && (
                          <button
                            type="button"
                            onClick={() => setMapFor(mapOpen ? null : order.reference)}
                            className={btnPrimary}
                          >
                            {mapOpen ? 'Hide map' : 'View on Map'}
                          </button>
                        )}
                        {hasLoc && (
                          <a
                            href={googleDirectionsUrl(Number(lat), Number(lng))}
                            target="_blank"
                            rel="noreferrer"
                            className={btnGhost}
                          >
                            Get Directions
                          </a>
                        )}
                        {hasLoc && (
                          <a
                            href={googleMapsUrl(Number(lat), Number(lng))}
                            target="_blank"
                            rel="noreferrer"
                            className={btnGhost}
                          >
                            Open in Google Maps
                          </a>
                        )}
                        {addressText && (
                          <button type="button" onClick={() => copyAddress(order)} className={btnGhost}>
                            Copy Address
                          </button>
                        )}
                        {order.customer?.phone && (
                          <a href={`tel:+91${order.customer.phone.replace(/\D/g, '').slice(-10)}`} className={btnGhost}>
                            Call Customer
                          </a>
                        )}
                      </div>

                      {mapOpen && hasLoc && (
                        <MapView
                          latitude={Number(lat)}
                          longitude={Number(lng)}
                          height={200}
                          className="mt-2.5"
                          label={`Customer location for order ${order.reference}`}
                        />
                      )}
                    </div>

                    {order.status === 'OUT_FOR_DELIVERY' && (() => {
                      const riderId = (order as Order & { deliveryPersonId?: string }).deliveryPersonId || '';
                      const rider = persons.find(p => p._id === riderId);
                      if (!rider) return null;
                      const rLat = rider.lastLatitude ?? null;
                      const rLng = rider.lastLongitude ?? null;
                      if (!hasCoords(rLat, rLng)) {
                        return (
                          <div className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-[11.5px] leading-relaxed text-amber-900">
                            🛵 {rider.name} has not shared live location yet. Open this Delivery tab on the rider's phone and tap "Share location".
                          </div>
                        );
                      }
                      const fresh = isFreshLocation(rider.lastLocationAt);
                      const kmToCustomer = hasLoc
                        ? distanceKm(
                            { latitude: Number(rLat), longitude: Number(rLng) },
                            { latitude: Number(lat), longitude: Number(lng) }
                          )
                        : null;
                      const riderMapOpen = riderMapFor === order.reference;
                      return (
                        <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50/60 p-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className={`text-[11px] font-bold ${fresh ? 'text-emerald-800' : 'text-[var(--ink)]/55'}`}>
                              🛵 {rider.name} · {fresh ? 'Live' : 'Last seen'} {timeAgo(rider.lastLocationAt)}
                            </p>
                            {typeof kmToCustomer === 'number' && (
                              <span className="text-[10.5px] font-semibold text-[var(--ink)]/60">
                                {kmToCustomer} km from customer
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 text-[10.5px] text-[var(--ink)]/55">
                            📍 {formatCoords(Number(rLat), Number(rLng))}
                          </p>
                          <div className="mt-1.5 flex flex-wrap gap-1.5">
                            <button
                              type="button"
                              onClick={() => setRiderMapFor(riderMapOpen ? null : order.reference)}
                              className={btnPrimary}
                            >
                              {riderMapOpen ? 'Hide rider map' : 'View rider on map'}
                            </button>
                            <a
                              href={googleDirectionsUrl(Number(rLat), Number(rLng))}
                              target="_blank"
                              rel="noreferrer"
                              className={btnGhost}
                            >
                              Directions to rider
                            </a>
                            {hasLoc && (
                              <a
                                href={googleRouteUrl(
                                  { latitude: Number(rLat), longitude: Number(rLng) },
                                  { latitude: Number(lat), longitude: Number(lng) }
                                )}
                                target="_blank"
                                rel="noreferrer"
                                className={btnGhost}
                              >
                                Route to customer
                              </a>
                            )}
                            {rider.phone && (
                              <a href={`tel:${rider.phone}`} className={btnGhost}>
                                Call rider
                              </a>
                            )}
                          </div>
                          {riderMapOpen && (
                            <MapView
                              latitude={Number(rLat)}
                              longitude={Number(rLng)}
                              destination={
                                hasLoc
                                  ? { latitude: Number(lat), longitude: Number(lng), label: 'Customer drop' }
                                  : null
                              }
                              zoom={16}
                              height={200}
                              className="mt-2"
                              label={`Live location of ${rider.name} and customer drop point`}
                            />
                          )}
                        </div>
                      );
                    })()}

                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <select
                        className={`${input} !w-auto min-w-[170px] !py-2`}
                        value={(order as Order & { deliveryPersonId?: string }).deliveryPersonId || ''}
                        onChange={e => assign(order, e.target.value)}
                        disabled={busy}
                        aria-label={`Assign delivery person for ${order.reference}`}
                      >
                        <option value="">Assign delivery person…</option>
                        {activePersons.map(p => (
                          <option key={p._id} value={p._id}>
                            {p.name} · {p.phone}
                          </option>
                        ))}
                      </select>
                      {order.status === 'READY' && (
                        <button type="button" disabled={busy} onClick={() => move(order, 'OUT_FOR_DELIVERY')} className={btnPrimary}>
                          🛵 Out for delivery
                        </button>
                      )}
                      {order.status === 'OUT_FOR_DELIVERY' && (
                        <button type="button" disabled={busy} onClick={() => move(order, 'DELIVERED')} className="rounded-full bg-emerald-600 px-4 py-2 text-[12px] font-semibold text-white disabled:opacity-50">
                          ✓ Delivered
                        </button>
                      )}
                      {order.status === 'NEW' && (
                        <button type="button" disabled={busy} onClick={() => move(order, 'ACCEPTED')} className={btnPrimary}>
                          Accept order
                        </button>
                      )}
                      {order.status === 'ACCEPTED' && (
                        <button type="button" disabled={busy} onClick={() => move(order, 'PACKING')} className={btnPrimary}>
                          Start packing
                        </button>
                      )}
                      {order.status === 'PACKING' && (
                        <button type="button" disabled={busy} onClick={() => move(order, 'READY')} className={btnPrimary}>
                          Mark ready
                        </button>
                      )}
                      {order.deliveryPersonName && (
                        <span className="text-[11px] text-[var(--ink)]/50">👤 {order.deliveryPersonName}</span>
                      )}
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => cancelDelivery(order)}
                        className={btnDanger}
                        title="Cancel this order or report a failed delivery with a reason"
                      >
                        ✕ Failed / Cancel
                      </button>
                    </div>
                  </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div className={card}>
            <h2 className="text-[13px] font-bold text-[var(--leaf-900)]">Delivered today ({board?.deliveredToday.length ?? 0})</h2>
            {(board?.deliveredToday.length ?? 0) === 0 ? (
              <p className="mt-2 text-[12px] text-[var(--ink)]/45">No deliveries completed today yet.</p>
            ) : (
              <ul className="mt-2 divide-y divide-[var(--leaf-900)]/6">
                {board!.deliveredToday.map(order => (
                  <li key={order.reference} className="flex justify-between gap-2 py-2 text-[12px]">
                    <span className="truncate text-[var(--ink)]/60">
                      {order.reference} · {order.customer?.name}
                      {order.deliveryPersonName ? ` · ${order.deliveryPersonName}` : ''}
                    </span>
                    <span className="shrink-0 font-semibold text-[var(--leaf-900)]">{money(order.total)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
