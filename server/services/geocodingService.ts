import type { MapLocation } from '../../src/shared/types.ts';

interface Coords {
  lat: number;
  lon: number;
}

const geocodeCache = new Map<string, Coords | null>();

export async function geocodePlace(query: string): Promise<Coords | null> {
  const key = query.trim().toLowerCase();
  if (!key) return null;
  if (geocodeCache.has(key)) {
    return geocodeCache.get(key) ?? null;
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(query)}`;
    const res = await fetch(url, {
      headers: {
        'User-Agent': 'TripMateAI/1.0 (travel-itinerary-planner)',
        'Accept-Language': 'en',
      },
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (!res.ok) {
      geocodeCache.set(key, null);
      return null;
    }

    const data = (await res.json()) as Array<{ lat?: string; lon?: string }>;
    if (!Array.isArray(data) || data.length === 0) {
      geocodeCache.set(key, null);
      return null;
    }

    const lat = Number(data[0].lat);
    const lon = Number(data[0].lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
      geocodeCache.set(key, null);
      return null;
    }

    const coords = { lat, lon };
    geocodeCache.set(key, coords);
    return coords;
  } catch (err) {
    console.warn(`[geocoding] Failed for "${query}":`, err instanceof Error ? err.message : err);
    geocodeCache.set(key, null);
    return null;
  }
}

export async function resolveMapLocations(params: {
  origin: string;
  destination: string;
  hotels: Array<{ name: string; location: string }>;
  attractions: Array<{ name: string; day: number }>;
}): Promise<{ locations: MapLocation[]; warnings: string[] }> {
  const locations: MapLocation[] = [];
  const warnings: string[] = [];

  const [originCoords, destCoords] = await Promise.all([
    geocodePlace(params.origin),
    geocodePlace(params.destination),
  ]);

  if (originCoords) {
    locations.push({
      id: 'origin',
      name: params.origin,
      type: 'origin',
      latitude: originCoords.lat,
      longitude: originCoords.lon,
      subtitle: 'Starting location',
    });
  } else {
    warnings.push(`Map coordinates for starting location "${params.origin}" could not be verified.`);
  }

  if (destCoords) {
    locations.push({
      id: 'destination',
      name: params.destination,
      type: 'destination',
      latitude: destCoords.lat,
      longitude: destCoords.lon,
      subtitle: 'Primary destination',
    });
  } else {
    warnings.push(`Map coordinates for destination "${params.destination}" could not be verified.`);
  }

  // Geocode up to 3 hotels and up to 6 key attractions concurrently with polite pacing
  const hotelTargets = params.hotels.slice(0, 3);
  const hotelResults = await Promise.all(
    hotelTargets.map(async (h, idx) => {
      const coords = await geocodePlace(`${h.name}, ${params.destination}`);
      if (!coords) return null;
      return {
        id: `hotel-${idx}`,
        name: h.name,
        type: 'hotel' as const,
        latitude: coords.lat,
        longitude: coords.lon,
        subtitle: h.location,
      };
    })
  );
  for (const hr of hotelResults) {
    if (hr) locations.push(hr);
  }

  const uniqueAttractions: Array<{ name: string; day: number }> = [];
  const seenAttr = new Set<string>();
  for (const attr of params.attractions) {
    const clean = attr.name.trim();
    const norm = clean.toLowerCase();
    if (clean && !seenAttr.has(norm)) {
      seenAttr.add(norm);
      uniqueAttractions.push({ name: clean, day: attr.day });
    }
    if (uniqueAttractions.length >= 6) break;
  }

  const attrResults = await Promise.all(
    uniqueAttractions.map(async (a, idx) => {
      const coords = await geocodePlace(`${a.name}, ${params.destination}`);
      if (!coords) return null;
      // Sanity check distance if destination coords exist (avoid matching unrelated country names)
      if (destCoords) {
        const dLat = Math.abs(coords.lat - destCoords.lat);
        const dLon = Math.abs(coords.lon - destCoords.lon);
        if (dLat > 2.5 || dLon > 2.5) return null;
      }
      return {
        id: `attr-${idx}`,
        name: a.name,
        type: 'attraction' as const,
        latitude: coords.lat,
        longitude: coords.lon,
        subtitle: `Day ${a.day} sightseeing`,
        day: a.day,
      };
    })
  );
  for (const ar of attrResults) {
    if (ar) locations.push(ar);
  }

  return { locations, warnings };
}
