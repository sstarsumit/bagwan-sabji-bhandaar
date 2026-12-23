import { useCallback, useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  getAdminProducts,
  getAdminSeasonal,
  updateAdminSeasonal,
  uploadContentImage,
  type AdminProduct
} from './adminApi';
import { btnGhost, btnLime, btnPrimary, card, input, label, sectionTitle } from './ui';
import { SeasonalShowcase } from '../components/SeasonalSection';
import type { Product } from '../data/veggies';
import type { Season, SeasonalCollectionData } from '../lib/contentApi';

const SEASON_META: Record<Season, { label: string; emoji: string; hint: string }> = {
  winter: { label: 'Winter', emoji: '❄️', hint: 'Snowflakes, snowy clouds and a cool blue look' },
  summer: { label: 'Summer', emoji: '☀️', hint: 'Sunlight glow, warm gradients and floating light' },
  monsoon: { label: 'Monsoon', emoji: '🌧️', hint: 'Raindrops, clouds and a fresh green look' },
  spring: { label: 'Spring', emoji: '🌸', hint: 'Floating petals and a fresh pastel look' }
};

const SEASON_ORDER: Season[] = ['winter', 'summer', 'monsoon', 'spring'];

interface SeasonalForm {
  title: string;
  headline: string;
  description: string;
  bannerImage: string;
  productIds: string[];
  animationEnabled: boolean;
  discountPercent: string;
  autoSchedule: boolean;
  startDate: string;
  endDate: string;
  published: boolean;
  active: boolean;
}

function toLocalInput(value: string | null) {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function formFromCollection(c: SeasonalCollectionData): SeasonalForm {
  return {
    title: c.title,
    headline: c.headline,
    description: c.description,
    bannerImage: c.bannerImage,
    productIds: c.productIds,
    animationEnabled: c.animationEnabled,
    discountPercent: String(c.discountPercent || 0),
    autoSchedule: c.autoSchedule,
    startDate: toLocalInput(c.startDate),
    endDate: toLocalInput(c.endDate),
    published: c.published,
    active: c.active
  };
}

function isLiveNow(c: SeasonalCollectionData) {
  if (!c.published || !c.active) return false;
  if (!c.autoSchedule) return true;
  const now = Date.now();
  if (c.startDate && now < new Date(c.startDate).getTime()) return false;
  if (c.endDate && now > new Date(c.endDate).getTime()) return false;
  return true;
}

export default function Seasonal() {
  const [collections, setCollections] = useState<SeasonalCollectionData[]>([]);
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [selected, setSelected] = useState<Season | null>(null);
  const [form, setForm] = useState<SeasonalForm | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);

  const load = useCallback(async (keepSeason?: Season | null) => {
    setLoading(true);
    try {
      const [seasonalRes, productList] = await Promise.all([getAdminSeasonal(), getAdminProducts()]);
      setCollections(seasonalRes.data);
      setProducts(productList);
      const target = keepSeason ?? selected;
      if (target) {
        const current = seasonalRes.data.find(c => c.season === target);
        if (current) {
          setSelected(target);
          setForm(formFromCollection(current));
        }
      }
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load seasonal collections');
    } finally {
      setLoading(false);
    }
  }, [selected]);

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selectSeason = (season: Season) => {
    const current = collections.find(c => c.season === season);
    if (!current) return;
    setSelected(season);
    setForm(formFromCollection(current));
    setMessage(null);
    setError(null);
  };

  const setField = <K extends keyof SeasonalForm>(key: K, value: SeasonalForm[K]) =>
    setForm(prev => (prev ? { ...prev, [key]: value } : prev));

  const toggleProduct = (id: string) =>
    setForm(prev => {
      if (!prev) return prev;
      return {
        ...prev,
        productIds: prev.productIds.includes(id) ? prev.productIds.filter(p => p !== id) : [...prev.productIds, id]
      };
    });

  const payloadFromForm = (f: SeasonalForm) => ({
    title: f.title.trim(),
    headline: f.headline.trim(),
    description: f.description.trim(),
    bannerImage: f.bannerImage.trim(),
    productIds: f.productIds,
    animationEnabled: f.animationEnabled,
    discountPercent: Number(f.discountPercent) || 0,
    autoSchedule: f.autoSchedule,
    startDate: f.startDate ? new Date(f.startDate).toISOString() : null,
    endDate: f.endDate ? new Date(f.endDate).toISOString() : null,
    published: f.published,
    active: f.active
  });

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!form || !selected) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      await updateAdminSeasonal(selected, payloadFromForm(form));
      setMessage(`${SEASON_META[selected].label} collection saved`);
      await load(selected);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save collection');
    } finally {
      setBusy(false);
    }
  };

  const activate = async (season: Season) => {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      await updateAdminSeasonal(season, { active: true });
      setMessage(`${SEASON_META[season].label} is now the active season`);
      await load(selected);
      if (selected === season) {
        // refresh the form for the current season
        setForm(prev => (prev ? { ...prev, active: true } : prev));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not activate the season');
    } finally {
      setBusy(false);
    }
  };

  const uploadBanner = async (file: File | null) => {
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const url = await uploadContentImage(file);
      setField('bannerImage', url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  const previewCollection = useMemo<SeasonalCollectionData | null>(() => {
    if (!selected || !form) return null;
    const draft = payloadFromForm(form);
    return {
      season: selected,
      ...draft,
      startDate: draft.startDate,
      endDate: draft.endDate,
      products: []
    };
  }, [selected, form]);

  const previewProducts = useMemo(() => {
    if (!form) return [];
    return products.filter(p => form.productIds.includes(p.id)) as unknown as Product[];
  }, [form, products]);

  return (
    <div className="space-y-4">
      <div>
        <h1 className={sectionTitle}>Seasonal collections</h1>
        <p className="mt-1 text-[13px] text-[var(--ink)]/50">
          Manage the “Season’s Fresh Picks” section on the homepage. Only the active, published season is shown to customers.
        </p>
      </div>

      {error && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-[12px] text-red-700">{error}</p>}
      {message && <p className="rounded-xl bg-emerald-50 px-3 py-2 text-[12px] text-emerald-800">{message}</p>}

      {loading && collections.length === 0 ? (
        <p className="text-[13px] text-[var(--ink)]/50">Loading seasonal collections…</p>
      ) : (
        <>
          {/* Season cards */}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {SEASON_ORDER.map(season => {
              const item = collections.find(c => c.season === season);
              if (!item) return null;
              const meta = SEASON_META[season];
              const live = isLiveNow(item);
              return (
                <button
                  key={season}
                  type="button"
                  onClick={() => selectSeason(season)}
                  className={`rounded-2xl border p-3.5 text-left transition ${
                    selected === season
                      ? 'border-[var(--leaf-900)] bg-white shadow-[0_16px_40px_-28px_rgba(4,18,10,0.6)]'
                      : 'border-[var(--leaf-900)]/8 bg-white/70 hover:border-[var(--leaf-600)]/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[13px] font-bold text-[var(--leaf-900)]">
                      {meta.emoji} {meta.label}
                    </span>
                    {live ? (
                      <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide text-emerald-800">Live</span>
                    ) : item.active ? (
                      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide text-amber-800">Active</span>
                    ) : (
                      <span className="rounded-full bg-[var(--cream)] px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide text-[var(--ink)]/45">Off</span>
                    )}
                  </div>
                  <p className="mt-2 truncate text-[12px] font-semibold text-[var(--leaf-900)]">{item.title || 'No title'}</p>
                  <p className="mt-0.5 text-[11px] text-[var(--ink)]/45">
                    {item.productIds.length} products · {item.published ? 'Published' : 'Draft'}
                    {item.autoSchedule ? ' · Scheduled' : ' · Manual'}
                  </p>
                </button>
              );
            })}
          </div>

          {form && selected && (
            <form onSubmit={save} className={`${card} space-y-4`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-[13px] font-bold text-[var(--leaf-900)]">
                  Edit {SEASON_META[selected].emoji} {SEASON_META[selected].label} collection
                </h2>
                <div className="flex flex-wrap gap-1.5">
                  {!form.active && (
                    <button type="button" disabled={busy} onClick={() => activate(selected)} className={btnGhost}>
                      Make {SEASON_META[selected].label} active
                    </button>
                  )}
                  <button type="button" onClick={() => setPreviewOpen(true)} className={btnPrimary}>
                    Preview
                  </button>
                </div>
              </div>
              <p className="rounded-xl bg-[var(--cream)] px-3 py-2 text-[11.5px] text-[var(--ink)]/55">
                {SEASON_META[selected].hint}. Only one season can be active at a time. With automatic dates on, the collection
                goes live at the start date and stops at the end date.
              </p>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className={label}>Section title</span>
                  <input className={`${input} mt-1`} value={form.title} onChange={e => setField('title', e.target.value)} placeholder={`${SEASON_META[selected].label}'s Fresh Picks`} />
                </label>
                <label className="block">
                  <span className={label}>Headline</span>
                  <input className={`${input} mt-1`} value={form.headline} onChange={e => setField('headline', e.target.value)} />
                </label>
                <label className="block sm:col-span-2">
                  <span className={label}>Seasonal description</span>
                  <textarea className={`${input} mt-1`} rows={2} value={form.description} onChange={e => setField('description', e.target.value)} />
                </label>
                <label className="block sm:col-span-2">
                  <span className={label}>Banner image URL</span>
                  <input className={`${input} mt-1`} value={form.bannerImage} onChange={e => setField('bannerImage', e.target.value)} placeholder="/uploads/content-xxxx.jpg" />
                </label>
                <label className="block">
                  <span className={label}>Or upload banner (JPG/PNG/WebP)</span>
                  <input
                    className={`${input} mt-1 !py-2`}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    disabled={uploading}
                    onChange={e => uploadBanner(e.target.files?.[0] ?? null)}
                  />
                  {uploading && <span className="mt-1 block text-[11px] text-[var(--ink)]/45">Uploading…</span>}
                </label>
                {form.bannerImage && (
                  <div className="flex items-end">
                    <img src={form.bannerImage} alt="Banner preview" className="h-20 w-full max-w-[220px] rounded-xl object-cover" />
                  </div>
                )}
                <label className="block">
                  <span className={label}>Seasonal discount (% off, optional)</span>
                  <input
                    className={`${input} mt-1`}
                    type="number"
                    min="0"
                    max="90"
                    step="0.5"
                    inputMode="decimal"
                    value={form.discountPercent}
                    onChange={e => setField('discountPercent', e.target.value)}
                  />
                </label>
              </div>

              <div className="flex flex-wrap gap-x-5 gap-y-2">
                <label className="flex items-center gap-2 text-[12px] text-[var(--ink)]/70">
                  <input type="checkbox" className="h-4 w-4 accent-[var(--leaf-600)]" checked={form.published} onChange={e => setField('published', e.target.checked)} />
                  Published (visible to customers)
                </label>
                <label className="flex items-center gap-2 text-[12px] text-[var(--ink)]/70">
                  <input type="checkbox" className="h-4 w-4 accent-[var(--leaf-600)]" checked={form.animationEnabled} onChange={e => setField('animationEnabled', e.target.checked)} />
                  Enable {SEASON_META[selected].label.toLowerCase()} animations
                </label>
                <label className="flex items-center gap-2 text-[12px] text-[var(--ink)]/70">
                  <input type="checkbox" className="h-4 w-4 accent-[var(--leaf-600)]" checked={form.autoSchedule} onChange={e => setField('autoSchedule', e.target.checked)} />
                  Automatic start and end dates
                </label>
                <label className="flex items-center gap-2 text-[12px] text-[var(--ink)]/70">
                  <input type="checkbox" className="h-4 w-4 accent-[var(--leaf-600)]" checked={form.active} onChange={e => setField('active', e.target.checked)} />
                  Active season (shown on homepage)
                </label>
              </div>

              {form.autoSchedule && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block">
                    <span className={label}>Start date and time</span>
                    <input className={`${input} mt-1`} type="datetime-local" value={form.startDate} onChange={e => setField('startDate', e.target.value)} />
                  </label>
                  <label className="block">
                    <span className={label}>End date and time</span>
                    <input className={`${input} mt-1`} type="datetime-local" value={form.endDate} onChange={e => setField('endDate', e.target.value)} />
                  </label>
                </div>
              )}

              <div>
                <p className={label}>Products in this collection ({form.productIds.length})</p>
                <div className="mt-2 flex max-h-[220px] flex-wrap gap-1.5 overflow-y-auto rounded-xl bg-[var(--cream)]/60 p-2.5">
                  {products.map(p => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => toggleProduct(p.id)}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-[11.5px] font-semibold transition ${
                        form.productIds.includes(p.id)
                          ? 'border-[var(--leaf-900)] bg-[var(--leaf-900)] text-white'
                          : 'border-[var(--leaf-900)]/10 bg-white text-[var(--ink)]/55'
                      }`}
                    >
                      <img src={p.image} alt="" className="h-4 w-4 rounded-full object-cover" />
                      {p.name}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <button type="submit" disabled={busy || uploading} className={`${btnLime} !py-3 sm:!px-8`}>
                  {busy ? 'Saving…' : 'Save collection'}
                </button>
                <button type="button" onClick={() => setPreviewOpen(true)} className={btnGhost}>
                  Preview before publishing
                </button>
              </div>
            </form>
          )}
        </>
      )}

      {previewOpen && previewCollection && (
        <motion.div
          className="fixed inset-0 z-[85] overflow-y-auto bg-[var(--leaf-900)]/70 p-3 backdrop-blur-sm sm:p-6"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          role="dialog"
          aria-modal="true"
          aria-label="Seasonal collection preview"
          onClick={() => setPreviewOpen(false)}
        >
          <div className="mx-auto max-w-[1100px]" onClick={event => event.stopPropagation()}>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-white">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[var(--lime)]">Preview</p>
                <p className="text-[13px] font-semibold">
                  {previewCollection.title || `${SEASON_META[previewCollection.season].label}'s Fresh Picks`} ·{' '}
                  {previewCollection.published ? 'Published' : 'Draft — not visible to customers yet'}
                </p>
              </div>
              <button type="button" onClick={() => setPreviewOpen(false)} className="rounded-full bg-white px-4 py-2 text-[12px] font-semibold text-[var(--leaf-900)]">
                Close preview
              </button>
            </div>
            <SeasonalShowcase collection={previewCollection} products={previewProducts} preview />
          </div>
        </motion.div>
      )}
    </div>
  );
}
