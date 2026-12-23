import { useEffect, useState } from 'react';
import { getDashboard, type AdminInfo, type DashboardData } from './adminApi';
import { STATUS_LABEL, STATUS_TONE, btnGhost, card, formatDateTime, money, sectionTitle } from './ui';
import { formatQty } from '../lib/quantity';

export default function Dashboard({
  admin,
  tick,
  onNavigate
}: {
  admin: AdminInfo;
  tick: number;
  onNavigate: (section: string, ref?: string) => void;
}) {
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    getDashboard()
      .then(res => {
        if (alive) setData(res);
      })
      .catch(err => {
        if (alive) setError(err instanceof Error ? err.message : 'Could not load dashboard');
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [tick]);

  if (loading && !data) return <p className="text-sm text-[var(--ink)]/50">Loading dashboard…</p>;
  if (error && !data) return <p className="rounded-xl bg-red-50 px-3 py-2 text-[13px] text-red-700">{error}</p>;
  if (!data) return null;

  const { metrics, lowStock, recentOrders, salesOverview, whatsapp, shop } = data;
  const maxRevenue = Math.max(1, ...salesOverview.map(d => d.revenue));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className={sectionTitle}>Namaste, {admin.name.split(' ')[0]}</h1>
          <p className="mt-1 text-[13px] text-[var(--ink)]/50">
            Live shop overview · {new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}
          </p>
        </div>
        <button type="button" onClick={() => onNavigate('orders')} className={btnGhost}>
          Open orders →
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
        {[
          { label: "Today's orders", value: String(metrics.todayOrders), tone: 'text-[var(--leaf-900)]' },
          { label: "Today's revenue", value: money(metrics.todayRevenue), tone: 'text-[var(--leaf-600)]' },
          { label: 'Pending orders', value: String(metrics.pendingOrders), tone: 'text-amber-700' },
          { label: 'Delivered today', value: String(metrics.completedToday), tone: 'text-emerald-700' },
          { label: 'Products selling', value: `${metrics.availableProducts}/${metrics.totalProducts}`, tone: 'text-[var(--leaf-900)]' },
          { label: 'Low stock items', value: String(metrics.lowStockCount), tone: metrics.lowStockCount ? 'text-red-600' : 'text-[var(--leaf-900)]' }
        ].map(item => (
          <div key={item.label} className={card}>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--ink)]/40">{item.label}</p>
            <p className={`font-display mt-1.5 text-[24px] font-black leading-none ${item.tone}`}>{item.value}</p>
          </div>
        ))}
      </div>

      {!whatsapp.configured && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-[12px] leading-relaxed text-amber-900">
          <strong>WhatsApp alerts are not connected.</strong> Orders still work and are saved. To get new-order and
          customer updates on WhatsApp, add <code>WHATSAPP_PHONE_NUMBER_ID</code> and <code>WHATSAPP_ACCESS_TOKEN</code>{' '}
          to the server <code>.env</code> file, then restart the API.
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-[1.3fr_0.7fr]">
        <div className={card}>
          <h2 className="text-[13px] font-bold text-[var(--leaf-900)]">Last 7 days</h2>
          <div className="mt-4 flex h-40 items-end gap-2">
            {salesOverview.map(day => (
              <div key={day.date} className="flex min-w-0 flex-1 flex-col items-center gap-1.5">
                <span className="text-[10px] font-semibold text-[var(--ink)]/45">{day.revenue ? money(day.revenue) : ''}</span>
                <div
                  className="w-full rounded-t-lg bg-gradient-to-t from-[var(--leaf-600)] to-[var(--leaf-400)]"
                  style={{ height: `${Math.max(4, (day.revenue / maxRevenue) * 100)}%` }}
                  title={`${day.date}: ${day.orders} orders, ${money(day.revenue)}`}
                />
                <span className="text-[10px] font-semibold text-[var(--ink)]/45">{day.label}</span>
              </div>
            ))}
          </div>
        </div>

        <div className={card}>
          <div className="flex items-center justify-between">
            <h2 className="text-[13px] font-bold text-[var(--leaf-900)]">Low stock</h2>
            <span className="text-[11px] text-[var(--ink)]/40">{lowStock.length} items</span>
          </div>
          {lowStock.length === 0 ? (
            <p className="mt-3 text-[12px] text-[var(--ink)]/45">All products have healthy stock.</p>
          ) : (
            <ul className="mt-3 space-y-2">
              {lowStock.slice(0, 6).map(item => (
                <li key={item.id} className="flex items-center justify-between gap-2 text-[12px]">
                  <span className="truncate font-semibold text-[var(--leaf-900)]">{item.name}</span>
                  <span className="shrink-0 rounded-full bg-red-50 px-2 py-0.5 text-[11px] font-bold text-red-600">
                    {formatQty(item, item.stockUnits)} left
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className={card}>
        <div className="flex items-center justify-between">
          <h2 className="text-[13px] font-bold text-[var(--leaf-900)]">Recent orders</h2>
          <button type="button" onClick={() => onNavigate('orders')} className="text-[12px] font-semibold text-[var(--leaf-600)]">
            View all →
          </button>
        </div>
        {recentOrders.length === 0 ? (
          <p className="mt-3 text-[12px] text-[var(--ink)]/45">No orders yet. New orders show here live.</p>
        ) : (
          <ul className="mt-3 divide-y divide-[var(--leaf-900)]/6">
            {recentOrders.map(order => (
              <li key={order.reference}>
                <button
                  type="button"
                  onClick={() => onNavigate('orders', order.reference)}
                  className="flex w-full items-center justify-between gap-3 py-2.5 text-left"
                >
                  <span className="min-w-0">
                    <span className="block truncate text-[13px] font-semibold text-[var(--leaf-900)]">
                      {order.customer?.name} · {order.customer?.phone}
                    </span>
                    <span className="block text-[11px] text-[var(--ink)]/45">
                      {order.reference} · {formatDateTime(order.createdAt)} · {order.items.length} items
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

      <p className="text-[11px] text-[var(--ink)]/40">
        Delivery radius {shop.deliveryRadiusKm} km · Free within {shop.freeDeliveryWithinKm} km · Fee {money(shop.deliveryFee)} ·
        Minimum order {money(shop.minOrderValue)}
      </p>
    </div>
  );
}
