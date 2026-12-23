import { Router } from 'express';
import { getSettings } from '../repositories/settingsRepo.js';
import { haversineKm, isValidCoord, roundKm, toCoord } from '../lib/geo.js';

const router = Router();

function fail(status, error) {
  return Object.assign(new Error(error), { status });
}

const clean = (value, max = 120) => String(value ?? '').trim().slice(0, max);

/* Small in-memory cache so dragging the pin does not spam the geocoder. */
const cache = new Map();
const CACHE_LIMIT = 200;

function cacheKey(lat, lng) {
  return `${lat.toFixed(4)},${lng.toFixed(4)}`;
}

function cacheGet(key) {
  const hit = cache.get(key);
  if (!hit) return null;
  if (Date.now() - hit.at > 10 * 60 * 1000) {
    cache.delete(key);
    return null;
  }
  return hit.value;
}

function cacheSet(key, value) {
  cache.set(key, { at: Date.now(), value });
  if (cache.size > CACHE_LIMIT) {
    const oldest = cache.keys().next().value;
    cache.delete(oldest);
  }
}

function pickGoogle(result) {
  const components = result?.address_components ?? [];
  const find = (...types) => {
    for (const type of types) {
      const part = components.find(item => item.types?.includes(type));
      if (part?.long_name) return part.long_name;
    }
    return '';
  };
  return {
    fullAddress: result?.formatted_address ?? '',
    houseNumber: find('street_number'),
    street: find('route', 'neighborhood'),
    locality: find('sublocality_level_1', 'sublocality', 'locality'),
    landmark: '',
    city: find('locality', 'administrative_area_level_2'),
    state: find('administrative_area_level_1'),
    pincode: find('postal_code'),
    source: 'google'
  };
}

function pickOpenStreetMap(data) {
  const a = data?.address ?? {};
  const street = [a.house_number, a.road].filter(Boolean).join(' ');
  return {
    fullAddress: data?.display_name ?? '',
    houseNumber: clean(a.house_number, 30),
    street: clean(a.road || a.pedestrian || a.neighbourhood || '', 120),
    locality: clean(a.suburb || a.neighbourhood || a.residential || a.village || a.town || '', 120),
    landmark: clean(a.amenity || '', 120),
    city: clean(a.city || a.town || a.village || a.county || '', 60),
    state: clean(a.state || '', 60),
    pincode: clean(a.postcode || '', 10),
    source: 'osm'
  };
}

async function reverseGoogle(lat, lng, key) {
  const url = `https://maps.googleapis.com/maps/api/geocode/json?latlng=${lat},${lng}&key=${encodeURIComponent(key)}&language=en&region=in`;
  const res = await fetch(url, { signal: AbortSignal.timeout(7000) });
  const body = await res.json().catch(() => null);
  const status = body?.status;
  if (status === 'OK' && body.results?.[0]) return pickGoogle(body.results[0]);
  if (status === 'ZERO_RESULTS') {
    throw fail(404, 'No address found for this spot. Move the pin or type your address by hand.');
  }
  throw fail(502, `Address lookup failed (${status || 'no response'}). Type your address by hand.`);
}

async function reverseOpenStreetMap(lat, lng) {
  const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&addressdetails=1&zoom=18&lat=${lat}&lon=${lng}`;
  const res = await fetch(url, {
    headers: {
      'User-Agent': 'BagwanSabjiBhandaar/1.0 (shop delivery address lookup)',
      Accept: 'application/json',
      'Accept-Language': 'en'
    },
    signal: AbortSignal.timeout(7000)
  });
  if (!res.ok) throw new Error(`OSM ${res.status}`);
  const data = await res.json().catch(() => null);
  if (!data || data.error || !data.display_name) {
    throw fail(404, 'No address found for this spot. Move the pin or type your address by hand.');
  }
  return pickOpenStreetMap(data);
}

/**
 * GET /api/geo/reverse?lat=..&lng=..
 * Turns coordinates into a readable address. Uses Google Geocoding when
 * GOOGLE_MAPS_API_KEY is set on the server, else free OpenStreetMap lookup.
 */
router.get('/reverse', async (req, res, next) => {
  try {
    const lat = toCoord(req.query.lat);
    const lng = toCoord(req.query.lng);
    if (!isValidCoord(lat, lng)) throw fail(400, 'This location is not valid. Move the pin and try again.');

    const key = cacheKey(lat, lng);
    const cached = cacheGet(key);
    if (cached) return res.json({ data: { ...cached, latitude: lat, longitude: lng } });

    const googleKey = (process.env.GOOGLE_MAPS_API_KEY || '').trim();
    let placed;
    if (googleKey) {
      try {
        placed = await reverseGoogle(lat, lng, googleKey);
      } catch (error) {
        if (error.status === 404) throw error;
        // Google failed (quota, key problem). Try the free lookup, then report clearly.
        placed = await reverseOpenStreetMap(lat, lng).catch(() => {
          throw fail(502, 'Could not find the address right now. Please type your address by hand.');
        });
      }
    } else {
      placed = await reverseOpenStreetMap(lat, lng).catch(error => {
        if (error.status === 404) throw error;
        throw fail(502, 'Could not reach the address service. Check your internet and try again, or type your address by hand.');
      });
    }

    const data = { ...placed, latitude: lat, longitude: lng };
    cacheSet(key, data);
    res.json({ data });
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/geo/check { latitude, longitude }
 * Server-side delivery eligibility using the shop pin and the Haversine formula.
 * The order API runs the same check again before it saves an order.
 */
router.post('/check', async (req, res, next) => {
  try {
    const lat = toCoord(req.body?.latitude);
    const lng = toCoord(req.body?.longitude);
    if (!isValidCoord(lat, lng)) throw fail(400, 'This location is not valid. Move the pin and try again.');

    const settings = await getSettings();
    const shopLat = toCoord(settings.shopLat);
    const shopLng = toCoord(settings.shopLng);
    const radiusKm = Number(settings.deliveryRadiusKm) || 0;
    const freeKm = Number(settings.freeDeliveryWithinKm) || 0;
    const fee = Number(settings.deliveryFee) || 0;

    if (!isValidCoord(shopLat, shopLng)) {
      return res.json({
        data: {
          shopConfigured: false,
          withinRadius: null,
          freeDelivery: null,
          distanceKm: null,
          deliveryFee: null,
          deliveryRadiusKm: radiusKm,
          freeDeliveryWithinKm: freeKm,
          standardFee: fee
        }
      });
    }

    const distanceKm = roundKm(haversineKm({ lat, lng }, { lat: shopLat, lng: shopLng }));
    const withinRadius = distanceKm <= radiusKm;
    const freeDelivery = withinRadius && distanceKm <= freeKm;
    res.json({
      data: {
        shopConfigured: true,
        withinRadius,
        freeDelivery,
        distanceKm,
        deliveryFee: withinRadius ? (freeDelivery ? 0 : fee) : null,
        deliveryRadiusKm: radiusKm,
        freeDeliveryWithinKm: freeKm,
        standardFee: fee
      }
    });
  } catch (error) {
    next(error);
  }
});

export default router;
