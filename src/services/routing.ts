export interface RoadRouteResult {
  waypoints: [number, number][];
  distanceKm: number;
  durationMins: number;
  isRoadRoute: boolean;
}

const routeCache = new Map<string, RoadRouteResult>();

/**
 * Fetches real Sri Lankan driving road geometry from OSRM (OpenStreetMap Routing Machine).
 * Coordinates passed in are [lat, lng]; OSRM expects lng,lat.
 */
export async function fetchSriLankaRoadRoute(
  points: [number, number][]
): Promise<RoadRouteResult> {
  if (points.length < 2) {
    return { waypoints: points, distanceKm: 0, durationMins: 0, isRoadRoute: false };
  }

  const cacheKey = points.map((p) => `${p[0].toFixed(4)},${p[1].toFixed(4)}`).join('|');
  const cached = routeCache.get(cacheKey);
  if (cached) return cached;

  const coordStr = points.map(([lat, lng]) => `${lng},${lat}`).join(';');
  const url = `https://router.project-osrm.org/route/v1/driving/${coordStr}?overview=full&geometries=geojson`;

  const controller = new AbortController();
  const timeoutId = globalThis.setTimeout(() => controller.abort(), 8000);

  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`OSRM status ${res.status}`);
    const data = (await res.json()) as {
      code?: string;
      routes?: Array<{
        distance: number;
        duration: number;
        geometry: { coordinates: [number, number][] };
      }>;
    };

    const route = data.routes?.[0];
    if (!route || !route.geometry?.coordinates?.length) {
      throw new Error('No road route returned');
    }

    const waypoints: [number, number][] = route.geometry.coordinates.map(([lng, lat]) => [lat, lng]);
    const result: RoadRouteResult = {
      waypoints,
      distanceKm: Math.max(1, Math.round(route.distance / 1000)),
      durationMins: Math.max(5, Math.round(route.duration / 60)),
      isRoadRoute: true,
    };

    routeCache.set(cacheKey, result);
    return result;
  } catch {
    return {
      waypoints: points,
      distanceKm: 0,
      durationMins: 0,
      isRoadRoute: false,
    };
  } finally {
    globalThis.clearTimeout(timeoutId);
  }
}
