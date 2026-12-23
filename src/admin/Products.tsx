import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  adjustAdminStock,
  can,
  createAdminProduct,
  deleteAdminProduct,
  getAdminProducts,
  getInventoryTransactions,
  updateAdminProduct,
  uploadProductImage,
  type AdminInfo,
  type AdminProduct,
  type InventoryTransaction
} from './adminApi';
import { btnDanger, btnGhost, btnLime, btnPrimary, card, formatDateTime, input, label, money, sectionTitle } from './ui';
import { formatQty, formatUnitPrice, presetLabel, rulesOf } from '../lib/quantity';

type Tab = 'products' | 'stock' | 'history';

interface ProductForm {
  id?: string;
  name: string;
  category: string;
  saleType: 'weight' | 'piece';
  unit: string;
  price: string;
  costPrice: string;
  presets: string;
  minQty: string;
  stepQty: string;
  maxQty: string;
  lowStockThreshold: string;
  stock: string;
  enabled: boolean;
  inStock: boolean;
  seasonal: boolean;
  popular: boolean;
  freshlyArrived: boolean;
  tagline: string;
  description: string;
  image: string;
  emoji: string;
}

const CATEGORIES = [
  'Root Vegetables',
  'Leafy & Brassica',
  'Nightshades',
  'Salad Greens',
  'Aromatics',
  'Gourds & Pumpkin',
  'Citrus',
  'Fruits'
];

const emptyForm = (): ProductForm => ({
  name: '',
  category: 'Root Vegetables',
  saleType: 'weight',
  unit: 'kg',
  price: '',
  costPrice: '',
  presets: '250, 500, 750, 1000',
  minQty: '250',
  stepQty: '250',
  maxQty: '',
  lowStockThreshold: '2000',
  stock: '0',
  enabled: true,
  inStock: true,
  seasonal: false,
  popular: false,
  freshlyArrived: false,
  tagline: '',
  description: '',
  image: '',
  emoji: '🥕'
});

function formFromProduct(p: AdminProduct): ProductForm {
  return {
    id: p.id,
    name: p.name,
    category: p.category,
    saleType: p.saleType,
    unit: p.unit,
    price: String(p.price),
    costPrice: String(p.costPrice ?? ''),
    presets: p.presets.join(', '),
    minQty: String(p.minQty),
    stepQty: String(p.stepQty),
    maxQty: p.maxQty ? String(p.maxQty) : '',
    lowStockThreshold: String(p.lowStockThreshold),
    stock: String(p.saleType === 'piece' ? p.stockQty : p.stockKg),
    enabled: p.enabled,
    inStock: p.inStock,
    seasonal: p.seasonal,
    popular: p.popular,
    freshlyArrived: Boolean(p.freshlyArrived),
    tagline: p.tagline || '',
    description: p.description || '',
    image: p.image || '',
    emoji: p.emoji || '🥕'
  };
}

function stockLabel(product: AdminProduct) {
  return product.saleType === 'piece'
    ? `${product.stockQty} ${product.unit === 'bunch' ? 'bunches' : 'pieces'}`
    : `${product.stockKg} kg`;
}

export default function Products({ admin, tick }: { admin: AdminInfo; tick: number }) {
  const [tab, setTab] = useState<Tab>('products');
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [transactions, setTransactions] = useState<InventoryTransaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [search, setSearch] = useState('');
  const [form, setForm] = useState<ProductForm | null>(null);
  const [uploading, setUploading] = useState(false);
  const [stockEdits, setStockEdits] = useState<Record<string, { mode: 'set' | 'add'; value: string; reason: string }>>({});

  const canProducts = can(admin, 'products') || can(admin, '*');
  const canInventory = can(admin, 'inventory') || can(admin, '*');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setProducts(await getAdminProducts());
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load products');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadHistory = useCallback(async () => {
    try {
      setTransactions(await getInventoryTransactions(100));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load stock history');
    }
  }, []);

  useEffect(() => {
    load();
  }, [load, tick]);

  useEffect(() => {
    if (tab === 'history') loadHistory();
  }, [tab, loadHistory, tick]);

  const run = async (fn: () => Promise<unknown>, okMessage: string) => {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      await fn();
      setMessage(okMessage);
      await load();
      if (tab === 'history') await loadHistory();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed');
    } finally {
      setBusy(false);
    }
  };

  const filtered = useMemo(
    () =>
      products.filter(p => (search.trim() ? p.name.toLowerCase().includes(search.trim().toLowerCase()) : true)),
    [products, search]
  );

  const setField = <K extends keyof ProductForm>(key: K, value: ProductForm[K]) =>
    setForm(prev => (prev ? { ...prev, [key]: value } : prev));

  const changeSaleType = (saleType: 'weight' | 'piece') => {
    setForm(prev =>
      prev
        ? {
            ...prev,
            saleType,
            unit: saleType === 'piece' ? 'piece' : 'kg',
            presets: saleType === 'piece' ? '1, 2, 3, 5' : '250, 500, 750, 1000',
            minQty: saleType === 'piece' ? '1' : '250',
            stepQty: saleType === 'piece' ? '1' : '250',
            lowStockThreshold: saleType === 'piece' ? '5' : '2000',
            stock: '0'
          }
        : prev
    );
  };

  const saveProduct = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!form) return;
    const payload: Record<string, unknown> = {
      name: form.name.trim(),
      category: form.category.trim(),
      saleType: form.saleType,
      unit: form.saleType === 'piece' ? (form.unit === 'bunch' ? 'bunch' : 'piece') : 'kg',
      price: Number(form.price),
      costPrice: form.costPrice === '' ? 0 : Number(form.costPrice),
      presets: form.presets,
      minQty: Number(form.minQty),
      stepQty: Number(form.stepQty),
      maxQty: form.maxQty === '' ? null : Number(form.maxQty),
      lowStockThreshold: Number(form.lowStockThreshold),
      enabled: form.enabled,
      inStock: form.inStock,
      seasonal: form.seasonal,
      popular: form.popular,
      freshlyArrived: form.freshlyArrived,
      tagline: form.tagline,
      description: form.description,
      image: form.image,
      emoji: form.emoji
    };
    if (!form.id) {
      if (form.saleType === 'piece') payload.stockQty = Number(form.stock) || 0;
      else payload.stockKg = Number(form.stock) || 0;
    }
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      if (form.id) {
        await updateAdminProduct(form.id, payload);
        setMessage(`${form.name} updated`);
      } else {
        await createAdminProduct(payload);
        setMessage(`${form.name} added`);
      }
      setForm(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save product');
    } finally {
      setBusy(false);
    }
  };

  const uploadImage = async (file: File | null) => {
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const url = await uploadProductImage(file);
      setField('image', url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  const adjustStock = (product: AdminProduct) => {
    const edit = stockEdits[product.id] ?? { mode: 'set' as const, value: '', reason: '' };
    const value = Number(edit.value);
    if (edit.value === '' || !Number.isFinite(value) || value < 0) {
      setError(`Enter a valid ${product.saleType === 'piece' ? 'piece count' : 'weight in kg'}`);
      return;
    }
    const units = product.saleType === 'piece' ? Math.round(value) : Math.round(value * 1000);
    const body =
      edit.mode === 'set'
        ? { absolute: units, reason: edit.reason || 'Manual stock set' }
        : { delta: units, reason: edit.reason || 'Manual stock added' };
    run(async () => {
      await adjustAdminStock(product.id, body);
      setStockEdits(prev => {
        const next = { ...prev };
        delete next[product.id];
        return next;
      });
    }, `${product.name} stock updated`);
  };

  const updateStockEdit = (id: string, patch: Partial<{ mode: 'set' | 'add'; value: string; reason: string }>) =>
    setStockEdits(prev => ({
      ...prev,
      [id]: { mode: 'set', value: '', reason: '', ...(prev[id] ?? {}), ...patch }
    }));

  const editForm = form ? rulesOf({ saleType: form.saleType, unit: form.unit, minQty: Number(form.minQty), stepQty: Number(form.stepQty), presets: form.presets.split(',').map(Number).filter(n => n > 0) }) : null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className={sectionTitle}>Products &amp; inventory</h1>
          <p className="mt-1 text-[13px] text-[var(--ink)]/50">Add products, change quantity rules, and correct stock.</p>
        </div>
        {canProducts && !form && (
          <button type="button" onClick={() => setForm(emptyForm())} className={btnLime}>
            + Add product
          </button>
        )}
      </div>

      {error && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-[12px] text-red-700">{error}</p>}
      {message && <p className="rounded-xl bg-emerald-50 px-3 py-2 text-[12px] text-emerald-800">{message}</p>}

      {form && canProducts && (
        <form onSubmit={saveProduct} className={`${card} space-y-3`}>
          <div className="flex items-center justify-between">
            <h2 className="text-[13px] font-bold text-[var(--leaf-900)]">{form.id ? `Edit ${form.name}` : 'New product'}</h2>
            <button type="button" onClick={() => setForm(null)} className={btnGhost}>
              Close
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <label className="block">
              <span className={label}>Name</span>
              <input className={`${input} mt-1`} value={form.name} onChange={e => setField('name', e.target.value)} required />
            </label>
            <label className="block">
              <span className={label}>Category</span>
              <select className={`${input} mt-1`} value={form.category} onChange={e => setField('category', e.target.value)}>
                {[...new Set([...CATEGORIES, form.category].filter(Boolean))].map(c => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className={label}>Sold by</span>
              <select
                className={`${input} mt-1`}
                value={form.saleType}
                onChange={e => changeSaleType(e.target.value as 'weight' | 'piece')}
              >
                <option value="weight">Weight (₹ per kg)</option>
                <option value="piece">Piece / bunch (₹ per piece)</option>
              </select>
            </label>
            {form.saleType === 'piece' && (
              <label className="block">
                <span className={label}>Unit name</span>
                <select className={`${input} mt-1`} value={form.unit} onChange={e => setField('unit', e.target.value)}>
                  <option value="piece">piece</option>
                  <option value="bunch">bunch</option>
                </select>
              </label>
            )}
            <label className="block">
              <span className={label}>Selling price (₹ per {form.saleType === 'piece' ? form.unit : 'kg'})</span>
              <input className={`${input} mt-1`} type="number" min="0" step="0.5" inputMode="decimal" value={form.price} onChange={e => setField('price', e.target.value)} required />
            </label>
            <label className="block">
              <span className={label}>Cost price (₹, for profit report)</span>
              <input className={`${input} mt-1`} type="number" min="0" step="0.5" inputMode="decimal" value={form.costPrice} onChange={e => setField('costPrice', e.target.value)} />
            </label>
            <label className="block">
              <span className={label}>Preset buttons ({form.saleType === 'piece' ? 'pieces' : 'grams'}, comma separated)</span>
              <input className={`${input} mt-1`} value={form.presets} onChange={e => setField('presets', e.target.value)} required />
            </label>
            <label className="block">
              <span className={label}>Minimum order ({form.saleType === 'piece' ? 'pieces' : 'grams'})</span>
              <input className={`${input} mt-1`} type="number" min="1" inputMode="numeric" value={form.minQty} onChange={e => setField('minQty', e.target.value)} required />
            </label>
            <label className="block">
              <span className={label}>+/- step ({form.saleType === 'piece' ? 'pieces' : 'grams'})</span>
              <input className={`${input} mt-1`} type="number" min="1" inputMode="numeric" value={form.stepQty} onChange={e => setField('stepQty', e.target.value)} required />
            </label>
            <label className="block">
              <span className={label}>Maximum per order (empty = no limit)</span>
              <input className={`${input} mt-1`} type="number" min="1" inputMode="numeric" value={form.maxQty} onChange={e => setField('maxQty', e.target.value)} />
            </label>
            <label className="block">
              <span className={label}>Low stock alert ({form.saleType === 'piece' ? 'pieces' : 'grams'})</span>
              <input className={`${input} mt-1`} type="number" min="0" inputMode="numeric" value={form.lowStockThreshold} onChange={e => setField('lowStockThreshold', e.target.value)} />
            </label>
            {!form.id && (
              <label className="block">
                <span className={label}>Opening stock ({form.saleType === 'piece' ? form.unit + 's' : 'kg'})</span>
                <input className={`${input} mt-1`} type="number" min="0" step={form.saleType === 'piece' ? '1' : '0.5'} inputMode="decimal" value={form.stock} onChange={e => setField('stock', e.target.value)} />
              </label>
            )}
            <label className="block">
              <span className={label}>Tagline</span>
              <input className={`${input} mt-1`} value={form.tagline} onChange={e => setField('tagline', e.target.value)} />
            </label>
            <label className="block sm:col-span-2 lg:col-span-3">
              <span className={label}>Description</span>
              <input className={`${input} mt-1`} value={form.description} onChange={e => setField('description', e.target.value)} />
            </label>
            <label className="block sm:col-span-2">
              <span className={label}>Image URL</span>
              <input className={`${input} mt-1`} value={form.image} onChange={e => setField('image', e.target.value)} placeholder="/produce/tomato.jpg" />
            </label>
            <label className="block">
              <span className={label}>Or upload image (JPG/PNG/WebP)</span>
              <input
                className={`${input} mt-1 !py-2`}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                disabled={uploading}
                onChange={e => uploadImage(e.target.files?.[0] ?? null)}
              />
              {uploading && <span className="mt-1 block text-[11px] text-[var(--ink)]/45">Uploading…</span>}
            </label>
          </div>

          {editForm && (
            <p className="rounded-xl bg-[var(--cream)] px-3 py-2 text-[11px] text-[var(--ink)]/60">
              Customer will see: {editForm.presets.map(p => `${presetLabel({ saleType: form.saleType }, p)} = ${money(form.price === '' ? 0 : Number(form.price) * (form.saleType === 'piece' ? p : p / 1000))}`).join(' · ')}
            </p>
          )}

          <div className="flex flex-wrap gap-x-4 gap-y-2">
            {(
              [
                ['enabled', 'Visible in shop'],
                ['inStock', 'In stock'],
                ['seasonal', 'Seasonal'],
                ['popular', 'Bestseller'],
                ['freshlyArrived', 'Fresh arrival']
              ] as [keyof ProductForm, string][]
            ).map(([key, text]) => (
              <label key={key} className="flex items-center gap-2 text-[12px] text-[var(--ink)]/65">
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-[var(--leaf-600)]"
                  checked={Boolean(form[key])}
                  onChange={e => setField(key, e.target.checked as never)}
                />
                {text}
              </label>
            ))}
          </div>

          <button type="submit" disabled={busy} className={`${btnLime} w-full !py-3 sm:w-auto sm:!px-8`}>
            {busy ? 'Saving…' : form.id ? 'Save changes' : 'Add product'}
          </button>
        </form>
      )}

      <div className="flex gap-1.5">
        {(
          [
            ['products', 'Products'],
            ['stock', 'Stock'],
            ['history', 'Stock history']
          ] as [Tab, string][]
        ).map(([value, text]) => (
          <button
            key={value}
            type="button"
            onClick={() => setTab(value)}
            className={`rounded-full px-4 py-2 text-[12px] font-semibold transition ${
              tab === value ? 'bg-[var(--leaf-900)] text-white' : 'bg-white text-[var(--ink)]/60'
            }`}
          >
            {text}
          </button>
        ))}
      </div>

      {tab === 'products' && (
        <div className={card}>
          <input className={`${input} mb-3`} placeholder="Search product…" value={search} onChange={e => setSearch(e.target.value)} />
          {loading && products.length === 0 ? (
            <p className="text-[13px] text-[var(--ink)]/50">Loading products…</p>
          ) : (
            <ul className="divide-y divide-[var(--leaf-900)]/6">
              {filtered.map(p => (
                <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <img src={p.image || `/produce/${p.id}.jpg`} alt="" className="h-11 w-11 shrink-0 rounded-xl object-cover" />
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-bold text-[var(--leaf-900)]">
                        {p.name}
                        {!p.enabled && <span className="ml-2 rounded-full bg-[var(--cream)] px-2 py-0.5 text-[9px] font-bold uppercase text-[var(--ink)]/45">Hidden</span>}
                        {p.lowStock && <span className="ml-2 rounded-full bg-red-100 px-2 py-0.5 text-[9px] font-bold uppercase text-red-700">Low stock</span>}
                      </p>
                      <p className="text-[11px] text-[var(--ink)]/50">
                        {formatUnitPrice(p)} · {formatQty(p, p.availableUnits)} in stock · min {formatQty(p, p.minQty)} · step {formatQty(p, p.stepQty)}
                        {p.maxQty ? ` · max ${formatQty(p, p.maxQty)}` : ''}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 gap-2">
                    {canProducts && (
                      <>
                        <button type="button" onClick={() => setForm(formFromProduct(p))} className={btnGhost}>
                          Edit
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => {
                            if (window.confirm(`Remove ${p.name} from the shop? Past orders keep their snapshot.`)) {
                              run(() => deleteAdminProduct(p.id), `${p.name} removed`);
                            }
                          }}
                          className={btnDanger}
                        >
                          Delete
                        </button>
                      </>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {tab === 'stock' && (
        <div className={card}>
          {!canInventory && <p className="mb-3 text-[12px] text-amber-700">Your role can view stock but not change it.</p>}
          {loading && products.length === 0 ? (
            <p className="text-[13px] text-[var(--ink)]/50">Loading stock…</p>
          ) : (
            <ul className="divide-y divide-[var(--leaf-900)]/6">
              {products.map(p => {
                const edit = stockEdits[p.id] ?? { mode: 'set' as const, value: '', reason: '' };
                const unitText = p.saleType === 'piece' ? (p.unit === 'bunch' ? 'bunches' : 'pieces') : 'kg';
                return (
                  <li key={p.id} className="py-3">
                    <div className="flex flex-wrap items-end gap-3">
                      <div className="min-w-[150px] flex-1">
                        <p className="text-[13px] font-bold text-[var(--leaf-900)]">{p.name}</p>
                        <p className="text-[11px] text-[var(--ink)]/50">
                          Now: <strong className={p.availableUnits <= p.lowStockThreshold ? 'text-red-600' : 'text-[var(--leaf-700)]'}>{formatQty(p, p.availableUnits)}</strong>
                          {' '}· alert below {formatQty(p, p.lowStockThreshold)} · {stockLabel(p)} recorded
                        </p>
                      </div>
                      {canInventory && (
                        <>
                          <select
                            className={`${input} !w-auto !py-2`}
                            value={edit.mode}
                            onChange={e => updateStockEdit(p.id, { mode: e.target.value as 'set' | 'add' })}
                            aria-label={`Stock action for ${p.name}`}
                          >
                            <option value="set">Set stock to</option>
                            <option value="add">Add stock</option>
                          </select>
                          <input
                            className={`${input} !w-[100px] !py-2`}
                            type="number"
                            min="0"
                            step={p.saleType === 'piece' ? '1' : '0.25'}
                            inputMode="decimal"
                            placeholder={unitText}
                            value={edit.value}
                            onChange={e => updateStockEdit(p.id, { value: e.target.value })}
                            aria-label={`New stock for ${p.name} in ${unitText}`}
                          />
                          <input
                            className={`${input} !w-[140px] !py-2`}
                            placeholder="Reason (optional)"
                            value={edit.reason}
                            onChange={e => updateStockEdit(p.id, { reason: e.target.value })}
                            aria-label={`Reason for stock change of ${p.name}`}
                          />
                          <button type="button" disabled={busy} onClick={() => adjustStock(p)} className={btnPrimary}>
                            Save
                          </button>
                        </>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}

      {tab === 'history' && (
        <div className={card}>
          {transactions.length === 0 ? (
            <p className="text-[12px] text-[var(--ink)]/45">No stock changes recorded yet.</p>
          ) : (
            <ul className="divide-y divide-[var(--leaf-900)]/6">
              {transactions.map(t => (
                <li key={t._id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-[12px]">
                  <span className="min-w-0">
                    <span className="block font-semibold text-[var(--leaf-900)]">
                      {t.productName}{' '}
                      <span className={t.delta < 0 ? 'text-red-600' : 'text-emerald-700'}>
                        {t.delta > 0 ? '+' : ''}
                        {t.delta}
                      </span>
                    </span>
                    <span className="block text-[11px] text-[var(--ink)]/50">
                      {t.type} · {t.reason}
                      {t.orderRef ? ` · ${t.orderRef}` : ''}
                    </span>
                  </span>
                  <span className="shrink-0 text-[11px] text-[var(--ink)]/40">{formatDateTime(t.createdAt)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
