import { useEffect, useState } from 'react';
import type { Product } from '../data/veggies';
import {
  availableUnits,
  defaultQty,
  formatQty,
  formatUnitPrice,
  isAvailable,
  lineTotal,
  maxAllowed,
  presetLabel,
  rulesOf,
  steppedQty,
  unitSuffix,
  validateQty
} from '../lib/quantity';

interface QuantitySelectorProps {
  product: Product;
  /** Current cart quantity in internal units (0 = not in cart). */
  value: number;
  onChange: (next: number) => void;
  /** Compact spacing for cart rows and narrow cards. */
  compact?: boolean;
  showPresets?: boolean;
}

/**
 * Reusable quantity selector driven by per-product configuration:
 * weight products use grams (presets / min / increment), piece products use pieces.
 * Includes preset buttons, +/- steppers, a validated manual input and live price.
 */
export default function QuantitySelector({
  product,
  value,
  onChange,
  compact = false,
  showPresets = true
}: QuantitySelectorProps) {
  const rules = rulesOf(product);
  const max = maxAllowed(product);
  const stock = availableUnits(product);
  const soldOut = !isAvailable(product);
  const suffix = unitSuffix(product);
  const minPriceQty = value > 0 ? value : Math.min(max || rules.minQty, Math.max(rules.minQty, defaultQty(product) || rules.minQty));
  const previewQty = value > 0 ? value : minPriceQty;
  const previewPrice = lineTotal(product, previewQty);

  const [draft, setDraft] = useState(value > 0 ? String(value) : '');
  const [error, setError] = useState('');

  useEffect(() => {
    setDraft(value > 0 ? String(value) : '');
    setError('');
  }, [value]);

  const commitManual = (raw: string) => {
    setDraft(raw);
    const trimmed = raw.trim();
    if (trimmed === '') {
      setError('');
      onChange(0);
      return;
    }
    if (!/^\d+$/.test(trimmed)) {
      setError(rules.saleType === 'piece' ? 'Enter a whole number' : 'Enter grams as a whole number');
      return;
    }
    const check = validateQty(product, Number(trimmed));
    if (!check.ok) {
      setError(check.error);
      return;
    }
    setError('');
    onChange(check.value);
  };

  const resetDraft = () => {
    setDraft(value > 0 ? String(value) : '');
    setError('');
  };

  const press = (direction: 1 | -1) => {
    setError('');
    onChange(steppedQty(product, value, direction));
  };

  const pickPreset = (preset: number) => {
    setError('');
    const check = validateQty(product, preset);
    if (!check.ok) {
      setError(check.error);
      return;
    }
    onChange(check.value);
  };

  const plusDisabled = soldOut || value >= max;
  const minusDisabled = soldOut || value <= 0;
  const active = value > 0;

  return (
    <div className={compact ? 'space-y-2' : 'space-y-2.5'}>
      {showPresets && (
        <div className={compact ? 'hidden sm:block' : undefined}>
          <div className="mb-1.5 hidden items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-[var(--ink)]/40 sm:flex">
            <span>Choose quantity</span>
            <span>{rules.saleType === 'piece' ? 'Pieces' : 'Weight'}</span>
          </div>
          <div className="grid grid-cols-4 gap-1.5" role="group" aria-label={`Quantity presets for ${product.name}`}>
            {rules.presets.map(preset => {
              const tooSmall = preset < rules.minQty;
              const tooBig = preset > max;
              const disabled = soldOut || tooSmall || tooBig;
              const selected = active && value === preset;
              return (
                <button
                  key={preset}
                  type="button"
                  onClick={() => pickPreset(preset)}
                  disabled={disabled}
                  aria-pressed={selected}
                  title={
                    tooBig
                      ? `Only ${formatQty(product, stock)} available`
                      : tooSmall
                        ? `Minimum is ${formatQty(product, rules.minQty)}`
                        : `${presetLabel(product, preset)} for ₹${lineTotal(product, preset)}`
                  }
                  className={`min-h-[38px] rounded-xl px-1 py-1.5 text-[11px] font-bold leading-none transition-all duration-200 active:scale-95 disabled:cursor-not-allowed disabled:opacity-35 ${
                    selected
                      ? 'bg-[var(--leaf-600)] text-white shadow-[0_8px_18px_-8px_rgba(18,60,34,0.9)] ring-2 ring-[var(--leaf-600)]/25'
                      : 'bg-[var(--cream)] text-[var(--leaf-900)]/75 hover:bg-[var(--leaf-500)]/15 hover:text-[var(--leaf-900)]'
                  }`}
                >
                  {presetLabel(product, preset)}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Stepper + manual input */}
      <div
        className={`flex items-center gap-1 rounded-2xl border p-1 transition-colors duration-200 sm:gap-1.5 ${
          active
            ? 'border-[var(--leaf-600)]/45 bg-[var(--leaf-500)]/[0.07]'
            : 'border-[var(--leaf-900)]/10 bg-white'
        }`}
      >
        <button
          type="button"
          onClick={() => press(-1)}
          disabled={minusDisabled}
          aria-label={value > 0 && value <= rules.minQty ? `Remove ${product.name}` : `Decrease ${product.name}`}
          className={`grid shrink-0 place-items-center rounded-xl bg-white text-lg font-bold text-[var(--leaf-900)] shadow-sm ring-1 ring-[var(--leaf-900)]/8 transition-all duration-150 hover:bg-[var(--cream)] active:scale-90 disabled:cursor-not-allowed disabled:opacity-35 sm:h-11 sm:w-11 ${compact ? 'h-9 w-9 sm:h-11 sm:w-11' : 'h-10 w-10 sm:h-11 sm:w-11'}`}
        >
          −
        </button>

        <div className="relative min-w-0 flex-1">
          <input
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            autoComplete="off"
            value={draft}
            onChange={event => commitManual(event.target.value)}
            onBlur={resetDraft}
            disabled={soldOut}
            aria-label={
              rules.saleType === 'piece'
                ? `Number of ${rules.unit === 'bunch' ? 'bunches' : 'pieces'} of ${product.name}`
                : `Quantity in grams of ${product.name}`
            }
            aria-invalid={Boolean(error)}
            placeholder={soldOut ? '—' : rules.saleType === 'piece' ? 'Qty' : compact ? 'gm' : 'Grams'}
            className={`${compact ? 'h-9 sm:h-11' : 'h-10 sm:h-11'} w-full rounded-xl border-0 bg-transparent px-2 text-center text-[16px] font-bold text-[var(--leaf-900)] outline-none placeholder:font-medium placeholder:text-[var(--ink)]/30 sm:h-11 sm:text-[14px]`}
          />
          <span className={`pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-[10px] font-semibold text-[var(--ink)]/40 ${compact ? 'hidden sm:inline' : ''}`}>
            {suffix}
          </span>
        </div>

        <button
          type="button"
          onClick={() => press(1)}
          disabled={plusDisabled}
          aria-label={`Increase ${product.name}`}
          className={`grid shrink-0 place-items-center rounded-xl bg-[var(--leaf-900)] text-lg font-bold text-[var(--lime)] shadow-sm transition-all duration-150 hover:bg-[var(--leaf-700)] active:scale-90 disabled:cursor-not-allowed disabled:opacity-35 sm:h-11 sm:w-11 ${compact ? 'h-9 w-9 sm:h-11 sm:w-11' : 'h-10 w-10 sm:h-11 sm:w-11'}`}
        >
          +
        </button>
      </div>

      {error && (
        <p role="alert" className="rounded-lg bg-red-50 px-2.5 py-1.5 text-[11px] font-medium text-red-700">
          {error}
        </p>
      )}

      {/* Live price + stock hint */}
      <div className={`flex-wrap items-center justify-between gap-x-2 gap-y-0.5 ${compact ? 'hidden sm:flex' : 'flex'}`}>
        <span className="text-[12px] font-bold text-[var(--leaf-600)]">
          ₹{previewPrice.toFixed(previewPrice % 1 === 0 ? 0 : 2)}
          <span className="ml-1 font-medium text-[var(--ink)]/45">
            {active ? `for ${formatQty(product, value)}` : `for ${formatQty(product, previewQty)}`}
          </span>
        </span>
        <span className="text-[10px] font-semibold text-[var(--ink)]/45">{formatUnitPrice(product)}</span>
      </div>
      {!soldOut && (
        <p className={`text-[10px] leading-snug text-[var(--ink)]/40 ${compact ? 'hidden sm:block' : ''}`}>
          Min {formatQty(product, rules.minQty)} · Step {formatQty(product, rules.stepQty)} · {formatQty(product, stock)} available
        </p>
      )}
    </div>
  );
}
