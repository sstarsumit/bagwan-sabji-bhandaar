import { useCallback, useEffect, useState } from 'react';
import { downloadReportCsv, getReport, type ReportData } from './adminApi';
import { btnGhost, btnPrimary, card, money, sectionTitle } from './ui';

function isoDay(date: Date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export default function Reports() {
  const [to, setTo] = useState(() => isoDay(new Date()));
  const [from, setFrom] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 6);
    return isoDay(d);
  });
  const [data, setData] = useState<ReportData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (fromDate: string, toDate: string) => {
    setLoading(true);
    setError(null);
    try {
      setData(await getReport(fromDate, toDate));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load report');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load(from, to);
  }, [load, from, to]);

  const quick = (days: number) => {
    const end = new Date();
    const start = new Date();
    start.setDate(start.getDate() - (days - 1));
    setFrom(isoDay(start));
    setTo(isoDay(end));
  };

  const exportCsv = async (type: 'orders' | 'products' | 'daily') => {
    setError(null);
    try {
      await downloadReportCsv(type, from, to);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Export failed');
    }
  };

  const maxDaily = Math.max(1, ...(data?.daily.map(d => d.revenue) ?? [1]));

  return (
    <div className="space-y-5">
      <div>
        <h1 className={sectionTitle}>Analytics &amp; reports</h1>
        <p className="mt-1 text-[13px] text-[var(--ink)]/50">Sales, best sellers, stock use and profit for any date range.</p>
      </div>

      <div className={`${card} flex flex-wrap items-end gap-3`}>
        <label className="block">
          <span className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--ink)]/45">From</span>
          <input type="date" value={from} max={to} onChange={e => setFrom(e.target.value)} className="mt-1 rounded-xl border border-[var(--leaf-900)]/12 bg-white px-3 py-2 text-[13px]" />
        </label>
        <label className="block">
          <span className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--ink)]/45">To</span>
          <input type="date" value={to} min={from} onChange={e => setTo(e.target.value)} className="mt-1 rounded-xl border border-[var(--leaf-900)]/12 bg-white px-3 py-2 text-[13px]" />
        </label>
        <div className="flex gap-2">
          <button type="button" onClick={() => quick(1)} className={btnGhost}>Today</button>
          <button type="button" onClick={() => quick(7)} className={btnGhost}>7 days</button>
          <button type="button" onClick={() => quick(30)} className={btnGhost}>30 days</button>
        </div>
        <div className="ml-auto flex flex-wrap gap-2">
          <button type="button" onClick={() => exportCsv('orders')} className={btnPrimary}>⬇ Orders CSV</button>
          <button type="button" onClick={() => exportCsv('products')} className={btnPrimary}>⬇ Products CSV</button>
          <button type="button" onClick={() => exportCsv('daily')} className={btnPrimary}>⬇ Daily CSV</button>
        </div>
      </div>

      {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-[12px] text-red-700">{error}</p>}
      {loading && !data && <p className="text-sm text-[var(--ink)]/50">Building report…</p>}

      {data && (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {[
              { label: 'Revenue', value: money(data.totals.revenue), tone: 'text-[var(--leaf-600)]' },
              { label: 'Orders', value: `${data.totals.orders} of ${data.totals.allOrders}`, tone: 'text-[var(--leaf-900)]' },
              { label: 'Average order', value: money(data.totals.averageOrderValue), tone: 'text-[var(--leaf-900)]' },
              { label: 'Estimated gross profit', value: money(data.totals.estimatedGrossProfit), tone: 'text-emerald-700' },
              { label: 'Product sales', value: money(data.totals.productRevenue), tone: 'text-[var(--leaf-900)]' },
              { label: 'Delivery charges', value: money(data.totals.totalDelivery), tone: 'text-[var(--leaf-900)]' },
              { label: 'Discounts given', value: money(data.totals.totalDiscount), tone: 'text-[var(--leaf-900)]' },
              { label: 'Cancelled / rejected', value: `${data.totals.cancelledOrders} · ${money(data.totals.cancelledValue)}`, tone: 'text-red-600' }
            ].map(item => (
              <div key={item.label} className={card}>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--ink)]/40">{item.label}</p>
                <p className={`font-display mt-1.5 text-[22px] font-black leading-none ${item.tone}`}>{item.value}</p>
              </div>
            ))}
          </div>

          {data.totals.costDataMissing && (
            <p className="rounded-xl bg-amber-50 px-3 py-2 text-[12px] text-amber-800">
              Some products have no cost price. Add cost prices in Products to get a full profit figure.
            </p>
          )}

          <div className={card}>
            <h2 className="text-[13px] font-bold text-[var(--leaf-900)]">Daily sales</h2>
            <div className="mt-4 flex h-36 items-end gap-1.5 overflow-x-auto">
              {data.daily.map(day => (
                <div key={day.date} className="flex min-w-[28px] flex-1 flex-col items-center gap-1">
                  <div
                    className="w-full rounded-t-md bg-gradient-to-t from-[var(--leaf-600)] to-[var(--leaf-400)]"
                    style={{ height: `${Math.max(3, (day.revenue / maxDaily) * 100)}%` }}
                    title={`${day.date}: ${day.orders} orders, ${money(day.revenue)}`}
                  />
                  <span className="text-[9px] text-[var(--ink)]/45">{day.label}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <div className={card}>
              <h2 className="text-[13px] font-bold text-[var(--leaf-900)]">Best sellers</h2>
              {data.bestSelling.length === 0 ? (
                <p className="mt-2 text-[12px] text-[var(--ink)]/45">No sales in this range.</p>
              ) : (
                <ol className="mt-3 space-y-2">
                  {data.bestSelling.map((item, index) => (
                    <li key={item.productId} className="flex items-center justify-between gap-2 text-[12px]">
                      <span className="flex min-w-0 items-center gap-2">
                        <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-[var(--cream)] text-[10px] font-bold">{index + 1}</span>
                        <span className="truncate font-semibold text-[var(--leaf-900)]">{item.name}</span>
                      </span>
                      <span className="shrink-0 text-[var(--ink)]/55">
                        {item.quantityLabel} · <strong className="text-[var(--leaf-900)]">{money(item.revenue)}</strong>
                      </span>
                    </li>
                  ))}
                </ol>
              )}
            </div>

            <div className={card}>
              <h2 className="text-[13px] font-bold text-[var(--leaf-900)]">Low sellers &amp; stock left</h2>
              <ul className="mt-3 space-y-2">
                {data.lowSelling.map(item => (
                  <li key={item.productId} className="flex items-center justify-between gap-2 text-[12px]">
                    <span className="truncate font-semibold text-[var(--leaf-900)]">{item.name}</span>
                    <span className="shrink-0 text-[var(--ink)]/55">
                      {item.quantityLabel ?? '0'} sold · {item.stockLabel} left
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className={card}>
            <h2 className="text-[13px] font-bold text-[var(--leaf-900)]">Stock consumption</h2>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[420px] text-left text-[12px]">
                <thead>
                  <tr className="border-b border-[var(--leaf-900)]/10 text-[10px] uppercase tracking-wider text-[var(--ink)]/45">
                    <th className="py-2 font-bold">Product</th>
                    <th className="py-2 font-bold">Sold</th>
                    <th className="py-2 font-bold">Revenue</th>
                    <th className="py-2 text-right font-bold">Stock left</th>
                  </tr>
                </thead>
                <tbody>
                  {data.stockConsumption.map(item => (
                    <tr key={item.productId} className="border-b border-[var(--leaf-900)]/6">
                      <td className="py-2 font-semibold text-[var(--leaf-900)]">{item.name}</td>
                      <td className="py-2 text-[var(--ink)]/60">{item.quantityLabel}</td>
                      <td className="py-2 text-[var(--ink)]/60">{money(item.revenue)}</td>
                      <td className="py-2 text-right text-[var(--ink)]/60">{item.remainingLabel}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
