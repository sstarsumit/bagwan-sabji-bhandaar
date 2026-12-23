/** Distance and coordinate helpers shared by the API (Haversine formula). */

export function toCoord(value) {
  if (value === null || value === undefined || value === '') return NaN;
  return Number(value);
}

/** True when lat/lng are real numbers inside valid ranges and not the null island (0,0). */
export function isValidCoord(lat, lng) {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return false;
  if (lat === 0 && lng === 0) return false;
  return true;
}

/** Great-circle distance in kilometres between two { lat, lng } points. */
export function haversineKm(a, b) {
  const R = 6371.0088;
  const toRad = deg => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function roundKm(km) {
  return Math.round(Number(km) * 100) / 100;
}
