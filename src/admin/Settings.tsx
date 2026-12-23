import { useCallback, useEffect, useState } from 'react';
import {
  can,
  getAdminSettings,
  getNotificationLogs,
  retryNotification,
  saveAdminSettings,
  sendTestNotification,
  type AdminInfo,
  type AdminSettings,
  type NotificationLog,
  type WhatsAppStatus
} from './adminApi';
import { btnGhost, btnLime, btnPrimary, card, formatDateTime, input, label, sectionTitle } from './ui';
import MapView from '../components/MapView';
import { formatCoords, getCurrentCoords, hasCoords } from '../lib/geo';

const STATUS_TONE: Record<string, string> = {
  sent: 'bg-emerald-100 text-emerald-800',
  failed: 'bg-red-100 text-red-700',
  skipped: 'bg-amber-100 text-amber-800'
};

export default function Settings({ admin }: { admin: AdminInfo }) {
  const [form, setForm] = useState<AdminSettings | null>(null);
  const [whatsapp, setWhatsapp] = useState<WhatsAppStatus | null>(null);
  const [logs, setLogs] = useState<NotificationLog[]>([]);
  const [testTo, setTestTo] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);

  const canEdit = can(admin, 'settings');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getAdminSettings();
      setForm(res.data);
      setWhatsapp(res.whatsapp);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load settings');
    } finally {
      setLoading(false);
    }
    if (canEdit) {
      getNotificationLogs()
        .then(setLogs)
        .catch(() => {});
    }
  }, [canEdit]);

  useEffect(() => {
    load();
  }, [load]);

  const set = <K extends keyof AdminSettings>(key: K, value: AdminSettings[K]) =>
    setForm(prev => (prev ? { ...prev, [key]: value } : prev));

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!form) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const res = await saveAdminSettings({
        shopName: form.shopName,
        logo: form.logo,
        phone: form.phone,
        whatsappNumber: form.whatsappNumber,
        address: form.address,
        city: form.city,
        openingHours: form.openingHours,
        publicUrl: form.publicUrl,
        shopLat: hasCoords(form.shopLat, form.shopLng) ? Number(form.shopLat) : null,
        shopLng: hasCoords(form.shopLat, form.shopLng) ? Number(form.shopLng) : null,
        deliveryRadiusKm: Number(form.deliveryRadiusKm),
        freeDeliveryWithinKm: Number(form.freeDeliveryWithinKm),
        deliveryFee: Number(form.deliveryFee),
        minOrderValue: Number(form.minOrderValue),
        freeDeliveryAbove: Number(form.freeDeliveryAbove),
        upiId: form.upiId,
        paymentOptions: form.paymentOptions
      });
      setForm(res.data);
      setWhatsapp(res.whatsapp);
      setMessage('Settings saved. The shop uses them right away.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save settings');
    } finally {
      setBusy(false);
    }
  };

  const testWhatsApp = async () => {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const log = await sendTestNotification(testTo.trim() || undefined);
      if (log.status === 'sent') setMessage('Test message sent on WhatsApp.');
      else if (log.status === 'skipped') setMessage(`Not sent: ${log.error || 'WhatsApp is not configured'}`);
      else setMessage(`Test failed: ${log.error || 'unknown error'}`);
      setLogs(await getNotificationLogs());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Test failed');
    } finally {
      setBusy(false);
    }
  };

  const retry = async (id: string) => {
    setBusy(true);
    setError(null);
    try {
      const log = await retryNotification(id);
      if (log.status === 'sent') setMessage('Message sent on retry.');
      else setMessage(`Retry result: ${log.status}${log.error ? ` — ${log.error}` : ''}`);
      setLogs(await getNotificationLogs());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Retry failed');
    } finally {
      setBusy(false);
    }
  };

  /** Set the shop pin from the owner's current device location (must be at the shop). */
  const useShopLocation = async () => {
    setLocating(true);
    setGeoError(null);
    try {
      const { latitude, longitude } = await getCurrentCoords();
      setForm(prev =>
        prev
          ? {
              ...prev,
              shopLat: Number(latitude.toFixed(6)),
              shopLng: Number(longitude.toFixed(6))
            }
          : prev
      );
      setMessage('Shop pin set from your current location. Press Save settings to keep it.');
    } catch (err) {
      setGeoError(err instanceof Error ? err.message : 'Could not get your location.');
    } finally {
      setLocating(false);
    }
  };

  const togglePayment = (option: string) => {
    if (!form) return;
    const list = form.paymentOptions.includes(option)
      ? form.paymentOptions.filter(o => o !== option)
      : [...form.paymentOptions, option];
    if (list.length === 0) {
      setError('Keep at least one payment option');
      return;
    }
    set('paymentOptions', list);
  };

  if (loading && !form) return <p className="text-sm text-[var(--ink)]/50">Loading settings…</p>;
  if (!form) return <p className="rounded-xl bg-red-50 px-3 py-2 text-[12px] text-red-700">{error || 'Settings unavailable'}</p>;

  return (
    <div className="space-y-5">
      <div>
        <h1 className={sectionTitle}>Settings</h1>
        <p className="mt-1 text-[13px] text-[var(--ink)]/50">Shop details, delivery rules, and WhatsApp notifications.</p>
      </div>

      {error && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-[12px] text-red-700">{error}</p>}
      {message && <p className="rounded-xl bg-emerald-50 px-3 py-2 text-[12px] text-emerald-800">{message}</p>}
      {!canEdit && (
        <p className="rounded-xl bg-[var(--cream)] px-3 py-2 text-[12px] text-[var(--ink)]/60">
          Only the shop owner can change these settings. You can still read them.
        </p>
      )}

      <form onSubmit={save} className={`${card} space-y-4`}>
        <h2 className="text-[13px] font-bold text-[var(--leaf-900)]">Shop details</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className={label}>Shop name</span>
            <input className={`${input} mt-1`} value={form.shopName} disabled={!canEdit} onChange={e => set('shopName', e.target.value)} />
          </label>
          <label className="block">
            <span className={label}>Logo URL</span>
            <input className={`${input} mt-1`} value={form.logo} disabled={!canEdit} onChange={e => set('logo', e.target.value)} />
          </label>
          <label className="block">
            <span className={label}>Phone</span>
            <input className={`${input} mt-1`} value={form.phone} disabled={!canEdit} onChange={e => set('phone', e.target.value)} />
          </label>
          <label className="block">
            <span className={label}>WhatsApp number (with country code)</span>
            <input className={`${input} mt-1`} inputMode="numeric" value={form.whatsappNumber} disabled={!canEdit} onChange={e => set('whatsappNumber', e.target.value)} />
          </label>
          <label className="block sm:col-span-2">
            <span className={label}>Shop address</span>
            <input className={`${input} mt-1`} value={form.address} disabled={!canEdit} onChange={e => set('address', e.target.value)} />
          </label>
          <label className="block">
            <span className={label}>City / village</span>
            <input className={`${input} mt-1`} value={form.city} disabled={!canEdit} onChange={e => set('city', e.target.value)} />
          </label>
          <label className="block">
            <span className={label}>Opening hours</span>
            <input className={`${input} mt-1`} value={form.openingHours} disabled={!canEdit} onChange={e => set('openingHours', e.target.value)} />
          </label>
          <label className="block sm:col-span-2">
            <span className={label}>Public website address (used in WhatsApp links)</span>
            <input className={`${input} mt-1`} placeholder="https://your-shop-domain.com" value={form.publicUrl} disabled={!canEdit} onChange={e => set('publicUrl', e.target.value)} />
          </label>
        </div>

        <h2 className="border-t border-[var(--leaf-900)]/8 pt-4 text-[13px] font-bold text-[var(--leaf-900)]">Shop location (delivery distance check)</h2>
        <p className="text-[12px] leading-relaxed text-[var(--ink)]/55">
          Set the exact shop pin. The server measures every delivery address from this point with the Haversine formula.
          Until both values are saved, the radius check stays off.
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className={label}>Shop latitude</span>
            <input
              className={`${input} mt-1`}
              type="number"
              step="0.000001"
              placeholder="e.g. 26.9124"
              value={form.shopLat ?? ''}
              disabled={!canEdit}
              onChange={e => set('shopLat', e.target.value === '' ? null : Number(e.target.value))}
            />
          </label>
          <label className="block">
            <span className={label}>Shop longitude</span>
            <input
              className={`${input} mt-1`}
              type="number"
              step="0.000001"
              placeholder="e.g. 75.7873"
              value={form.shopLng ?? ''}
              disabled={!canEdit}
              onChange={e => set('shopLng', e.target.value === '' ? null : Number(e.target.value))}
            />
          </label>
        </div>
        {canEdit && (
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={useShopLocation} disabled={locating} className={btnPrimary}>
              {locating ? 'Finding your location…' : '📍 Use my current location'}
            </button>
            <button
              type="button"
              onClick={() => {
                set('shopLat', null);
                set('shopLng', null);
              }}
              className={btnGhost}
            >
              Clear pin
            </button>
            <span className="text-[11px] text-[var(--ink)]/45">Use this while you stand at the shop.</span>
          </div>
        )}
        {geoError && <p className="rounded-xl bg-red-50 px-3 py-2 text-[12px] text-red-700">{geoError}</p>}
        {hasCoords(form.shopLat, form.shopLng) ? (
          <div>
            <MapView
              latitude={Number(form.shopLat)}
              longitude={Number(form.shopLng)}
              height={200}
              label="Shop location map. Drag to adjust the shop pin."
              onChange={(lat, lng) =>
                setForm(prev =>
                  prev ? { ...prev, shopLat: Number(lat.toFixed(6)), shopLng: Number(lng.toFixed(6)) } : prev
                )
              }
            />
            <p className="mt-1.5 text-[11px] text-[var(--ink)]/45">
              Shop pin: {formatCoords(Number(form.shopLat), Number(form.shopLng))} · Drag the map to adjust the pin, then save.
            </p>
          </div>
        ) : (
          <p className="rounded-xl bg-[var(--cream)] px-3 py-2 text-[12px] text-[var(--ink)]/55">
            Shop pin not set. Delivery distance is not checked until you set it.
          </p>
        )}

        <h2 className="border-t border-[var(--leaf-900)]/8 pt-4 text-[13px] font-bold text-[var(--leaf-900)]">Delivery &amp; order rules</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="block">
            <span className={label}>Delivery radius (km)</span>
            <input className={`${input} mt-1`} type="number" min="0" step="0.5" value={form.deliveryRadiusKm} disabled={!canEdit} onChange={e => set('deliveryRadiusKm', Number(e.target.value))} />
          </label>
          <label className="block">
            <span className={label}>Free delivery within (km)</span>
            <input className={`${input} mt-1`} type="number" min="0" step="0.5" value={form.freeDeliveryWithinKm} disabled={!canEdit} onChange={e => set('freeDeliveryWithinKm', Number(e.target.value))} />
          </label>
          <label className="block">
            <span className={label}>Delivery charge (₹)</span>
            <input className={`${input} mt-1`} type="number" min="0" value={form.deliveryFee} disabled={!canEdit} onChange={e => set('deliveryFee', Number(e.target.value))} />
          </label>
          <label className="block">
            <span className={label}>Minimum order value (₹)</span>
            <input className={`${input} mt-1`} type="number" min="0" value={form.minOrderValue} disabled={!canEdit} onChange={e => set('minOrderValue', Number(e.target.value))} />
          </label>
          <label className="block">
            <span className={label}>Free delivery above (₹, 0 = off)</span>
            <input className={`${input} mt-1`} type="number" min="0" value={form.freeDeliveryAbove} disabled={!canEdit} onChange={e => set('freeDeliveryAbove', Number(e.target.value))} />
          </label>
          <label className="block">
            <span className={label}>UPI ID (for UPI payment)</span>
            <input className={`${input} mt-1`} value={form.upiId} disabled={!canEdit} onChange={e => set('upiId', e.target.value)} />
          </label>
        </div>
        <div>
          <span className={label}>Payment options at checkout</span>
          <div className="mt-1.5 flex gap-2">
            {[
              ['cod', 'Cash on Delivery'],
              ['upi', 'UPI']
            ].map(([value, text]) => (
              <button
                key={value}
                type="button"
                disabled={!canEdit}
                onClick={() => togglePayment(value)}
                aria-pressed={form.paymentOptions.includes(value)}
                className={`rounded-full px-4 py-2 text-[12px] font-semibold transition disabled:opacity-50 ${
                  form.paymentOptions.includes(value) ? 'bg-[var(--leaf-900)] text-white' : 'bg-[var(--cream)] text-[var(--ink)]/60'
                }`}
              >
                {form.paymentOptions.includes(value) ? '✓ ' : ''}
                {text}
              </button>
            ))}
          </div>
        </div>

        {canEdit && (
          <button type="submit" disabled={busy} className={`${btnLime} w-full !py-3 sm:w-auto sm:!px-8`}>
            {busy ? 'Saving…' : 'Save settings'}
          </button>
        )}
      </form>

      {canEdit && (
        <div className={card}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-[13px] font-bold text-[var(--leaf-900)]">WhatsApp Cloud API</h2>
            <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase ${whatsapp?.configured ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
              {whatsapp?.configured ? 'Connected' : 'Not configured'}
            </span>
          </div>
          {whatsapp && !whatsapp.configured && (
            <p className="mt-2 text-[12px] leading-relaxed text-[var(--ink)]/55">
              Orders still work. Messages are logged as <strong>skipped</strong> (never shown as sent) until you add{' '}
              <code>WHATSAPP_PHONE_NUMBER_ID</code>, <code>WHATSAPP_ACCESS_TOKEN</code> and{' '}
              <code>SHOP_OWNER_WHATSAPP</code> to the server <code>.env</code> file and restart the API.
            </p>
          )}
          {whatsapp?.configured && (
            <p className="mt-2 text-[12px] text-[var(--ink)]/55">
              API {whatsapp.apiVersion} · Phone ID {whatsapp.phoneNumberIdMasked} · Access token {whatsapp.accessTokenSet ? 'set' : 'missing'}
            </p>
          )}

          <div className="mt-3 flex flex-wrap items-end gap-2">
            <label className="block min-w-[200px] flex-1">
              <span className={label}>Send test message to (optional, default owner)</span>
              <input className={`${input} mt-1`} inputMode="tel" placeholder="e.g. 9876543210" value={testTo} onChange={e => setTestTo(e.target.value)} />
            </label>
            <button type="button" disabled={busy} onClick={testWhatsApp} className={btnPrimary}>
              Send test message
            </button>
          </div>

          <h3 className="mt-5 text-[12px] font-bold text-[var(--leaf-900)]">Notification log</h3>
          {logs.length === 0 ? (
            <p className="mt-2 text-[12px] text-[var(--ink)]/45">No messages yet.</p>
          ) : (
            <ul className="mt-2 divide-y divide-[var(--leaf-900)]/6">
              {logs.map(log => (
                <li key={log._id} className="flex flex-wrap items-start justify-between gap-2 py-2.5 text-[12px]">
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2">
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${STATUS_TONE[log.status] ?? 'bg-[var(--cream)]'}`}>
                        {log.status}
                      </span>
                      <span className="font-semibold text-[var(--leaf-900)]">{log.event}</span>
                      <span className="text-[var(--ink)]/50">
                        → {log.recipientType} {log.to}
                        {log.orderRef ? ` · ${log.orderRef}` : ''}
                      </span>
                      <span className="text-[11px] text-[var(--ink)]/40">{formatDateTime(log.createdAt)}</span>
                    </p>
                    {log.error && <p className="mt-1 text-[11px] text-red-600">{log.error}</p>}
                    <p className="mt-1 line-clamp-2 whitespace-pre-wrap text-[11px] text-[var(--ink)]/45">{log.message}</p>
                  </div>
                  {log.status !== 'sent' && (
                    <button type="button" disabled={busy} onClick={() => retry(log._id)} className={btnGhost}>
                      Retry
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
