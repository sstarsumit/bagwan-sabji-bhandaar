import { useEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';

const TILE = 256;
const DEFAULT_ZOOM = 16;
const MIN_ZOOM = 12;
const MAX_ZOOM = 18;

function project(lat: number, lng: number, zoom: number) {
  const n = 2 ** zoom;
  const latRad = (lat * Math.PI) / 180;
  const x = ((lng + 180) / 360) * n * TILE;
  const y = ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n * TILE;
  return { x, y, n };
}

function unproject(x: number, y: number, zoom: number) {
  const n = 2 ** zoom;
  const lng = (x / (n * TILE)) * 360 - 180;
  const latRad = Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / (n * TILE))));
  return { lat: (latRad * 180) / Math.PI, lng };
}

const clampLat = (lat: number) => Math.max(-85, Math.min(85, lat));

/** Biggest zoom that keeps both points inside the map box. */
function fitZoomBetween(aLat: number, aLng: number, bLat: number, bLng: number, width: number, height: number, maxZoom: number) {
  const a = project(aLat, aLng, 0);
  const b = project(bLat, bLng, 0);
  const dx = Math.abs(a.x - b.x);
  const dy = Math.abs(a.y - b.y);
  const availX = Math.max(40, width / 2 - 24);
  const availY = Math.max(40, height / 2 - 64);
  const zx = dx > 1e-9 ? Math.log2(availX / dx) : Infinity;
  const zy = dy > 1e-9 ? Math.log2(availY / dy) : Infinity;
  const fit = Math.min(zx, zy);
  if (!Number.isFinite(fit)) return maxZoom;
  return Math.max(MIN_ZOOM, Math.min(maxZoom, Math.floor(fit)));
}

/**
 * Lightweight OpenStreetMap tile map (no API key needed).
 * The pin sits in the centre. When onChange is given, the user can drag the
 * map to move the pin to the exact delivery spot.
 */
export default function MapView({
  latitude,
  longitude,
  onChange,
  destination = null,
  zoom: zoomProp = DEFAULT_ZOOM,
  height = 200,
  className = '',
  label = 'Delivery location map'
}: {
  latitude: number;
  longitude: number;
  onChange?: (latitude: number, longitude: number) => void;
  /** Optional second pin, for example the customer drop point. The map zooms out to show both pins. */
  destination?: { latitude: number; longitude: number; label?: string } | null;
  zoom?: number;
  height?: number;
  className?: string;
  label?: string;
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(360);
  const [zoom, setZoom] = useState(zoomProp);
  const dragRef = useRef<{ x: number; y: number; active: boolean }>({ x: 0, y: 0, active: false });
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const measure = () => setWidth(Math.max(200, Math.round(el.clientWidth)));
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const editable = Boolean(onChange);
  const dest =
    destination && Number.isFinite(destination.latitude) && Number.isFinite(destination.longitude)
      ? { lat: clampLat(destination.latitude), lng: destination.longitude, label: destination.label || 'Destination' }
      : null;
  const zEff =
    dest && !editable ? fitZoomBetween(clampLat(latitude), longitude, dest.lat, dest.lng, width, height, zoom) : zoom;
  const { x, y, n } = project(clampLat(latitude), longitude, zEff);
  const destPos = dest ? project(dest.lat, dest.lng, zEff) : null;

  // Tiles that cover the visible box.
  const halfW = width / 2;
  const halfH = height / 2;
  const minCol = Math.floor((x - halfW) / TILE);
  const maxCol = Math.floor((x + halfW) / TILE);
  const minRow = Math.max(0, Math.floor((y - halfH) / TILE));
  const maxRow = Math.min(n - 1, Math.floor((y + halfH) / TILE));

  const tiles: { key: string; url: string; left: number; top: number }[] = [];
  for (let row = minRow; row <= maxRow; row += 1) {
    for (let col = minCol; col <= maxCol; col += 1) {
      const wrapped = ((col % n) + n) % n;
      tiles.push({
        key: `${zEff}-${col}-${row}`,
        url: `https://tile.openstreetmap.org/${zEff}/${wrapped}/${row}.png`,
        left: col * TILE - (x - halfW),
        top: row * TILE - (y - halfH)
      });
    }
  }

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!editable) return;
    dragRef.current = { x: event.clientX, y: event.clientY, active: true };
    setDragging(true);
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!editable || !dragRef.current.active) return;
    const dx = event.clientX - dragRef.current.x;
    const dy = event.clientY - dragRef.current.y;
    if (dx === 0 && dy === 0) return;
    dragRef.current.x = event.clientX;
    dragRef.current.y = event.clientY;
    const next = unproject(x - dx, y - dy, zoom);
    onChange?.(clampLat(next.lat), Math.max(-180, Math.min(180, next.lng)));
  };

  const endDrag = () => {
    dragRef.current.active = false;
    setDragging(false);
  };

  return (
    <div className={className}>
      <div
        ref={boxRef}
        role="application"
        aria-label={label}
        className={`relative w-full overflow-hidden rounded-2xl border border-[var(--leaf-900)]/10 bg-[var(--cream)] select-none ${
          editable ? (dragging ? 'cursor-grabbing' : 'cursor-grab') : ''
        }`}
        style={{ height, touchAction: editable ? 'none' : 'auto' }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
      >
        {tiles.map(tile => (
          <img
            key={tile.key}
            src={tile.url}
            alt=""
            draggable={false}
            loading="lazy"
            className="pointer-events-none absolute max-w-none"
            style={{ left: tile.left, top: tile.top, width: TILE, height: TILE }}
          />
        ))}

        {/* Pin stays in the centre of the map. */}
        <div className="pointer-events-none absolute left-1/2 top-1/2 z-10 -translate-x-1/2 -translate-y-full">
          <svg width="30" height="40" viewBox="0 0 30 40" aria-hidden="true">
            <path
              d="M15 1C7.3 1 1 7.2 1 14.9 1 25 15 39 15 39s14-14 14-24.1C29 7.2 22.7 1 15 1z"
              fill="#183D2B"
              stroke="#FFF9ED"
              strokeWidth="2"
            />
            <circle cx="15" cy="15" r="5" fill="#A8E05F" />
          </svg>
        </div>

        {/* Second pin: destination point, for example the customer address. */}
        {dest && destPos && (
          <div
            className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full"
            style={{ left: destPos.x - (x - halfW), top: destPos.y - (y - halfH) }}
          >
            <div className="flex flex-col items-center">
              <span className="mb-0.5 whitespace-nowrap rounded-full bg-red-700 px-2 py-0.5 text-[9px] font-bold text-white shadow-sm">
                {dest.label}
              </span>
              <svg width="26" height="34" viewBox="0 0 30 40" aria-hidden="true">
                <path
                  d="M15 1C7.3 1 1 7.2 1 14.9 1 25 15 39 15 39s14-14 14-24.1C29 7.2 22.7 1 15 1z"
                  fill="#B91C1C"
                  stroke="#FFF9ED"
                  strokeWidth="2"
                />
                <circle cx="15" cy="15" r="5" fill="#FFF9ED" />
              </svg>
            </div>
          </div>
        )}

        {editable && (
          <div className="absolute right-2 top-2 z-10 flex flex-col overflow-hidden rounded-xl border border-[var(--leaf-900)]/10 bg-white/95 shadow-sm">
            <button
              type="button"
              onClick={() => setZoom(z => Math.min(MAX_ZOOM, z + 1))}
              className="grid h-8 w-8 place-items-center text-[16px] font-bold text-[var(--leaf-900)] hover:bg-[var(--cream)]"
              aria-label="Zoom in"
            >
              +
            </button>
            <button
              type="button"
              onClick={() => setZoom(z => Math.max(MIN_ZOOM, z - 1))}
              className="grid h-8 w-8 place-items-center border-t border-[var(--leaf-900)]/10 text-[16px] font-bold text-[var(--leaf-900)] hover:bg-[var(--cream)]"
              aria-label="Zoom out"
            >
              −
            </button>
          </div>
        )}

        <span className="pointer-events-none absolute bottom-0 right-0 z-10 rounded-tl-md bg-white/80 px-1.5 py-0.5 text-[9px] text-[var(--ink)]/55">
          © OpenStreetMap
        </span>
      </div>
    </div>
  );
}
