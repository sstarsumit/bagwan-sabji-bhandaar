/** Browser location helpers and Google Maps links. */

export interface LatLng {
  latitude: number;
  longitude: number;
}

export function hasCoords(lat?: number | null, lng?: number | null): boolean {
  return (
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    Math.abs(lat) <= 90 &&
    Math.abs(lng) <= 180 &&
    !(lat === 0 && lng === 0)
  );
}

/** Clear, human message for each geolocation error. */
export function locationErrorMessage(error: unknown): string {
  const code = (error as { code?: number } | null)?.code;
  if (code === 1) {
    return 'Location permission is blocked. Allow location access in your browser settings, or type your address by hand.';
  }
  if (code === 2) {
    return 'GPS is not available right now. Turn on location services, or type your address by hand.';
  }
  if (code === 3) {
    return 'Your location took too long to find. Move to an open area and try again, or type your address by hand.';
  }
  if (error instanceof Error && error.message) return error.message;
  return 'Could not get your location. Please try again, or type your address by hand.';
}

/** Asks the browser for the current position. Call only after the customer taps the button. */
export function getCurrentCoords(): Promise<LatLng> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      reject(new Error('This browser does not support location. Please type your address by hand.'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      position => {
        const latitude = position.coords.latitude;
        const longitude = position.coords.longitude;
        if (!hasCoords(latitude, longitude)) {
          reject(new Error('The location received is not valid. Please try again, or type your address by hand.'));
          return;
        }
        resolve({ latitude, longitude });
      },
      error => reject(new Error(locationErrorMessage(error))),
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 }
    );
  });
}

/** Straight-line distance between two points in kilometres. */
export function distanceKm(a: LatLng, b: LatLng): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const radius = 6371;
  const dLat = toRad(b.latitude - a.latitude);
  const dLng = toRad(b.longitude - a.longitude);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.latitude)) * Math.cos(toRad(b.latitude)) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * radius * Math.asin(Math.sqrt(h)) * 100) / 100;
}

/** True when a live location was sent recently (default 5 minutes). */
export function isFreshLocation(at?: string | null, maxMinutes = 5): boolean {
  if (!at) return false;
  const time = new Date(at).getTime();
  if (Number.isNaN(time)) return false;
  return Date.now() - time <= maxMinutes * 60000;
}

/** Short text such as "just now" or "2 min ago". */
export function timeAgo(at?: string | null): string {
  if (!at) return '';
  const time = new Date(at).getTime();
  if (Number.isNaN(time)) return '';
  const seconds = Math.max(0, Math.round((Date.now() - time) / 1000));
  if (seconds < 60) return 'just now';
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  return `${hours} hr ago`;
}

export const formatCoords = (lat: number, lng: number) => `${lat.toFixed(6)}, ${lng.toFixed(6)}`;

export const googleMapsUrl = (lat: number, lng: number) =>
  `https://www.google.com/maps?q=${lat},${lng}`;

export const googleDirectionsUrl = (lat: number, lng: number) =>
  `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&travelmode=driving`;

/** Driving route from one point to another. */
export const googleRouteUrl = (from: LatLng, to: LatLng) =>
  `https://www.google.com/maps/dir/?api=1&origin=${from.latitude},${from.longitude}&destination=${to.latitude},${to.longitude}&travelmode=driving`;
