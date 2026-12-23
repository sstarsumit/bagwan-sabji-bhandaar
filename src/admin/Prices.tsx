import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  bulkPriceChange,
  cancelScheduledPrice,
  getPrices,
  restorePrice,
  setProductPrice,
  type AdminProduct,
  type PriceRow,
  type PricesData
} from './adminApi';
import { btnDanger, btnGhost, btnLime, btnPrimary, card, formatDateTime, input, money, sectionTitle } from './ui';
import { formatQty } from '../lib/quantity';

const unitLabel = (p: { saleType: string; unit: string }) => (p.saleType === 'piece' ? (p.unit === 'bunch' ? 'bunch' : 'piece') : 'kg');

function SourceLabel({ row }: { row: PriceRow }) {
  if (row.status === 'scheduled') {
    return (
      <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-bold uppercase text-indigo-800">
        Scheduled {formatDateTime(row.scheduledFor)}
      </span>
    );
  }
  if (row.status === 'cancelled') {
    return <span className="rounded-full bg-[var(--cream)] px-2 py-0.5 text-[10px] font-bold uppercase text-[var(--ink)]/45">Cancelled</span>;
  }
  return (
    <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-800">
      {row.source}
    </span>
  );
}

export default function Prices({ tick }: { tick: number }) {
  const [data, setData] = useState<PricesData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [search, setSearch] = useState('');
  const [edits, setEdits] = useState<Record<string, { price: string; when: string }>>({});
  const [bulkIds, setBulkIds] = useState<Set<string>>(new Set());
  const [bulkPercent, setBulkPercent] = useState('');
  const [bulkWhen, setBulkWhen] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setData(await getPrices());
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load prices');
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

  const products = useMemo(
    () =>
      (data?.products ?? []).filter(p =>
        search.trim() ? p.name.toLowerCase().includes(search.trim().toLowerCase()) : true
      ),
    [data, search]
  );

  const editOf = (p: AdminProduct) => edits[p.id] ?? { price: String(p.price), when: '' };

  const updateEdit = (id: string, patch: Partial<{ price: string; when: string }>) =>
    setEdits(prev => ({ ...prev, [id]: { ...(prev[id] ?? { price: '', when: '' }), ...patch } }));

  const savePrice = (product: AdminProduct) => {
    const edit = editOf(product);
    const price = Number(edit.price);
    if (!Number.isFinite(price) || price <= 0) {
      setError('Enter a price greater than zero');
      return;
    }
    run(async () => {
      const result = await setProductPrice(product.id, price, edit.when ? new Date(edit.when).toISOString() : undefined);
      setEdits(prev => {
        const next = { ...prev };
        delete next[product.id];
        return next;
      });
      return result;
    }, edit.when ? `${product.name} price scheduled for ${formatDateTime(new Date(edit.when).toISOString())}` : `${product.name} price updated to ${money(price)}`);
  };

  const applyBulk = () => {
    const percent = Number(bulkPercent);
    if (!Number.isFinite(percent) || percent === 0) {
      setError('Enter a non-zero percentage (for example 5 or -5)');
      return;
    }
    if (bulkIds.size === 0) {
      setError('Tick at least one product for the bulk change');
      return;
    }
    run(async () => {
      const res = await bulkPriceChange({
        ids: [...bulkIds],
        percent,
        scheduledFor: bulkWhen ? new Date(bulkWhen).toISOString() : undefined
      });
      setBulkIds(new Set());
      setBulkPercent('');
      setBulkWhen('');
      return res;
    }, bulkWhen ? `Scheduled ${percent}% change` : `Applied ${percent}% change to selected products`);
  };

  const toggleBulk = (id: string) =>
    setBulkIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  if (loading && !data) return <p className="text-sm text-[var(--ink)]/50">Loading prices…</p>;

  return (
    <div className="space-y-5">
      <div>
        <h1 className={sectionTitle}>Daily price management</h1>
        <p className="mt-1 text-[13px] text-[var(--ink)]/50">
          Change one price, many prices by percent, or schedule a future price. Every change is saved in history.
        </p>
      </div>

      {error && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-[12px] text-red-700">{error}</p>}
      {message && <p className="rounded-xl bg-emerald-50 px-3 py-2 text-[12px] text-emerald-800">{message}</p>}

      {data && (
        <div className="grid grid-cols-3 gap-3">
          <div className={card}>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--ink)]/40">Changes today</p>
            <p className="font-display mt-1.5 text-[24px] font-black text-[var(--leaf-900)]">{data.summary.totalChanges}</p>
          </div>
          <div className={card}>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--ink)]/40">Price increased</p>
            <p className="font-display mt-1.5 text-[24px] font-black text-red-600">{data.summary.increased}</p>
          </div>
          <div className={card}>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--ink)]/40">Price decreased</p>
            <p className="font-display mt-1.5 text-[24px] font-black text-emerald-700">{data.summary.decreased}</p>
          </div>
        </div>
      )}

      {/* Scheduled */}
      {data && data.scheduled.length > 0 && (
        <div className={card}>
          <h2 className="text-[13px] font-bold text-[var(--leaf-900)]">Scheduled price changes</h2>
          <ul className="mt-3 space-y-2">
            {data.scheduled.map(row => (
              <li key={row._id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-indigo-50 px-3 py-2 text-[12px]">
                <span className="font-semibold text-[var(--leaf-900)]">
                  {row.productName}: {money(row.oldPrice)} → {money(row.newPrice)} / {unitLabel(row)}
                </span>
                <span className="flex items-center gap-2">
                  <span className="text-[11px] text-indigo-800">Starts {formatDateTime(row.scheduledFor)}</span>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => run(() => cancelScheduledPrice(row._id), 'Scheduled change cancelled')}
                    className={btnGhost}
                  >
                    Cancel
                  </button>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Bulk */}
      <div className={card}>
        <h2 className="text-[13px] font-bold text-[var(--leaf-900)]">Bulk price change (%)</h2>
        <p className="mt-1 text-[11px] text-[var(--ink)]/45">
          Tick products below, enter a percent (positive to increase, negative to decrease). Leave the date empty to apply now.
        </p>
        <div className="mt-3 flex flex-wrap items-end gap-3">
          <label className="block">
            <span className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--ink)]/45">Percent</span>
            <input
              className={`${input} mt-1 !w-[120px]`}
              type="number"
              step="0.5"
              placeholder="e.g. 5"
              value={bulkPercent}
              onChange={e => setBulkPercent(e.target.value)}
            />
          </label>
          <label className="block">
            <span className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--ink)]/45">Schedule for (optional)</span>
            <input className={`${input} mt-1 !w-auto`} type="datetime-local" value={bulkWhen} onChange={e => setBulkWhen(e.target.value)} />
          </label>
          <button type="button" disabled={busy} onClick={applyBulk} className={btnLime}>
            Apply to {bulkIds.size} selected
          </button>
          {bulkIds.size > 0 && (
            <button type="button" onClick={() => setBulkIds(new Set())} className={btnGhost}>
              Clear selection
            </button>
          )}
        </div>
      </div>

      {/* Products */}
      <div className={card}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-[13px] font-bold text-[var(--leaf-900)]">Today&apos;s prices</h2>
          <input
            className={`${input} !w-auto min-w-[200px] !py-2`}
            placeholder="Search product…"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
        <ul className="mt-3 divide-y divide-[var(--leaf-900)]/6">
          {products.map(product => {
            const edit = editOf(product);
            const changed = edit.price !== String(product.price);
            const available = product.availableUnits;
            return (
              <li key={product.id} className="py-3">
                <div className="flex flex-wrap items-end gap-3">
                  <label className="flex min-w-[150px] flex-1 items-center gap-2.5 pt-1">
                    <input
                      type="checkbox"
                      className="h-4 w-4 accent-[var(--leaf-600)]"
                      checked={bulkIds.has(product.id)}
                      onChange={() => toggleBulk(product.id)}
                    />
                    <img src={product.image || `/produce/${product.id}.jpg`} alt="" className="h-9 w-9 rounded-lg object-cover" />
                    <span className="min-w-0">
                      <span className="block truncate text-[13px] font-semibold text-[var(--leaf-900)]">{product.name}</span>
                      <span className="block text-[11px] text-[var(--ink)]/45">
                        {money(product.price)}/{unitLabel(product)} · {formatQty(product, Math.max(0, product.saleType === 'piece' ? product.stockQty : product.stockKg * 1000))} in stock
                        {!product.enabled ? ' · hidden' : ''}
                      </span>
                    </span>
                  </label>
                  <div className="flex flex-wrap items-end gap-2">
                    <label className="block">
                      <span className="block text-[10px] font-semibold uppercase tracking-wider text-[var(--ink)]/40">New price ₹/{unitLabel(product)}</span>
                      <input
                        className={`${input} mt-1 !w-[110px] !py-2`}
                        type="number"
                        min="0"
                        step="0.5"
                        inputMode="decimal"
                        value={edit.price}
                        onChange={e => updateEdit(product.id, { price: e.target.value })}
                      />
                    </label>
                    <label className="block">
                      <span className="block text-[10px] font-semibold uppercase tracking-wider text-[var(--ink)]/40">Schedule (optional)</span>
                      <input
                        className={`${input} mt-1 !w-auto !py-2`}
                        type="datetime-local"
                        value={edit.when}
                        onChange={e => updateEdit(product.id, { when: e.target.value })}
                      />
                    </label>
                    <button
                      type="button"
                      disabled={busy || (!changed && edit.price === String(product.price) && !edit.when)}
                      onClick={() => savePrice(product)}
                      className={changed || edit.when ? btnLime : btnPrimary}
                    >
                      {edit.when ? 'Schedule' : 'Update'}
                    </button>
                  </div>
                </div>
                {edit.when && (
                  <p className="mt-1 text-[11px] text-indigo-700">Price will change automatically at {formatDateTime(new Date(edit.when).toISOString())}.</p>
                )}
                {available === 0 && (
                  <p className="mt-1 text-[11px] text-amber-700">Out of stock — price can still be set for later.</p>
                )}
              </li>
            );
          })}
          {products.length === 0 && <li className="py-3 text-[12px] text-[var(--ink)]/45">No products match the search.</li>}
        </ul>
      </div>

      {/* History */}
      {data && (
        <div className={card}>
          <h2 className="text-[13px] font-bold text-[var(--leaf-900)]">Price history</h2>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-[12px]">
              <thead>
                <tr className="border-b border-[var(--leaf-900)]/10 text-[10px] uppercase tracking-wider text-[var(--ink)]/45">
                  <th className="py-2 pr-2 font-bold">Product</th>
                  <th className="py-2 pr-2 font-bold">Old price</th>
                  <th className="py-2 pr-2 font-bold">New price</th>
                  <th className="py-2 pr-2 font-bold">Changed by</th>
                  <th className="py-2 pr-2 font-bold">When</th>
                  <th className="py-2 pr-2 font-bold">Type</th>
                  <th className="py-2 text-right font-bold">Action</th>
                </tr>
              </thead>
              <tbody>
                {data.history.map(row => (
                  <tr key={row._id} className="border-b border-[var(--leaf-900)]/6">
                    <td className="py-2 pr-2 font-semibold text-[var(--leaf-900)]">{row.productName}</td>
                    <td className="py-2 pr-2 text-[var(--ink)]/55">{money(row.oldPrice)}</td>
                    <td className="py-2 pr-2 font-semibold text-[var(--leaf-900)]">{money(row.newPrice)}</td>
                    <td className="py-2 pr-2 text-[var(--ink)]/55">{row.changedByName || '—'}</td>
                    <td className="py-2 pr-2 text-[var(--ink)]/55">{formatDateTime(row.appliedAt || row.createdAt)}</td>
                    <td className="py-2 pr-2">
                      <SourceLabel row={row} />
                    </td>
                    <td className="py-2 text-right">
                      {row.status === 'applied' && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => run(() => restorePrice(row._id), `${row.productName} price restored to ${money(row.oldPrice)}`)}
                          className={btnGhost}
                        >
                          Restore {money(row.oldPrice)}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
                {data.history.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-3 text-[12px] text-[var(--ink)]/45">No price changes yet.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
