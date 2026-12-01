import fs from 'node:fs';
import path from 'node:path';
import type {
  DashboardStats,
  DistrictInfo,
  GeoPoint,
  LayerCategory,
  LiveWeather,
  NearbyPlaceResult,
  PlaceDetailResponse,
  PlaceItem,
} from '../../src/types/gis.ts';

const USER_AGENT = 'GeoExploreUttarakhand/1.0 (Smart Tourism GIS Platform)';
const CACHE_DIR = path.resolve(process.cwd(), '.cache');
const CACHE_FILE = path.join(CACHE_DIR, 'uttarakhand-gis.json');
const CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours for open OSM/Wikipedia data

const UTTARAKHAND_DISTRICTS = [
  'Almora',
  'Bageshwar',
  'Chamoli',
  'Champawat',
  'Dehradun',
  'Haridwar',
  'Nainital',
  'Pauri Garhwal',
  'Pithoragarh',
  'Rudraprayag',
  'Tehri Garhwal',
  'Udham Singh Nagar',
  'Uttarkashi',
];

const WIKIPEDIA_SEARCH_HUBS: Array<{ name: string; lat: number; lng: number }> = [
  { name: 'Nainital', lat: 29.3919, lng: 79.4542 },
  { name: 'Almora', lat: 29.5971, lng: 79.6591 },
  { name: 'Dehradun', lat: 30.3165, lng: 78.0322 },
  { name: 'Mussoorie', lat: 30.4598, lng: 78.0644 },
  { name: 'Rishikesh', lat: 30.0869, lng: 78.2676 },
  { name: 'Haridwar', lat: 29.9457, lng: 78.1642 },
  { name: 'Chamoli Gopeshwar', lat: 30.4126, lng: 79.3193 },
  { name: 'Joshimath Auli', lat: 30.5506, lng: 79.566 },
  { name: 'Badrinath', lat: 30.7433, lng: 79.4938 },
  { name: 'Kedarnath', lat: 30.7352, lng: 79.0669 },
  { name: 'Rudraprayag', lat: 30.2844, lng: 78.9811 },
  { name: 'Uttarkashi', lat: 30.7268, lng: 78.4354 },
  { name: 'Gangotri', lat: 30.9947, lng: 78.9398 },
  { name: 'Yamunotri', lat: 31.014, lng: 78.46 },
  { name: 'Tehri', lat: 30.3775, lng: 78.4337 },
  { name: 'Pauri', lat: 30.1508, lng: 78.7775 },
  { name: 'Lansdowne', lat: 29.8377, lng: 78.6871 },
  { name: 'Pithoragarh', lat: 29.5829, lng: 80.2182 },
  { name: 'Munsiyari', lat: 30.0668, lng: 80.2377 },
  { name: 'Bageshwar', lat: 29.8362, lng: 79.7713 },
  { name: 'Champawat', lat: 29.3361, lng: 80.091 },
  { name: 'Ranikhet', lat: 29.6434, lng: 79.4322 },
  { name: 'Bhimtal', lat: 29.3461, lng: 79.5519 },
  { name: 'Haldwani', lat: 29.2183, lng: 79.513 },
  { name: 'Corbett Ramnagar', lat: 29.3948, lng: 79.1265 },
  { name: 'Kausani', lat: 29.8445, lng: 79.6039 },
  { name: 'Chopta', lat: 30.486, lng: 79.216 },
  { name: 'Valley of Flowers', lat: 30.728, lng: 79.6053 },
  { name: 'Roorkee', lat: 29.8543, lng: 77.888 },
  { name: 'Rudrapur', lat: 28.973, lng: 79.3999 },
];

const WIKIPEDIA_CATEGORIES: Array<{ title: string; defaultCat: LayerCategory }> = [
  { title: 'Category:Tourist_attractions_in_Uttarakhand', defaultCat: 'attractions' },
  { title: 'Category:Hill_stations_in_Uttarakhand', defaultCat: 'attractions' },
  { title: 'Category:National_parks_of_Uttarakhand', defaultCat: 'attractions' },
  { title: 'Category:Waterfalls_of_Uttarakhand', defaultCat: 'attractions' },
  { title: 'Category:Lakes_of_Uttarakhand', defaultCat: 'lakes' },
  { title: 'Category:Hindu_temples_in_Uttarakhand', defaultCat: 'temples' },
  { title: 'Category:Forts_in_Uttarakhand', defaultCat: 'historical' },
  { title: 'Category:Museums_in_Uttarakhand', defaultCat: 'historical' },
  { title: 'Category:Mountain_passes_of_Uttarakhand', defaultCat: 'trekking' },
  { title: 'Category:Glaciers_of_Uttarakhand', defaultCat: 'trekking' },
  { title: 'Category:Mountains_of_Uttarakhand', defaultCat: 'viewpoints' },
];

const PHOTON_QUERIES: Array<{ query: string; forcedCat?: LayerCategory; limit: number }> = [
  { query: 'Nainital hotel', forcedCat: 'hotels', limit: 15 },
  { query: 'Mussoorie hotel', forcedCat: 'hotels', limit: 15 },
  { query: 'Dehradun hotel', forcedCat: 'hotels', limit: 15 },
  { query: 'viewpoint Uttarakhand', forcedCat: 'viewpoints', limit: 25 },
  { query: 'museum fort Uttarakhand', forcedCat: 'historical', limit: 20 },
  { query: 'hospital Dehradun', forcedCat: 'facilities', limit: 12 },
  { query: 'hospital Nainital Haridwar', forcedCat: 'facilities', limit: 12 },
  { query: 'bus station Uttarakhand', forcedCat: 'facilities', limit: 15 },
];

const ALL_CATEGORIES: LayerCategory[] = [
  'attractions',
  'lakes',
  'temples',
  'trekking',
  'hotels',
  'viewpoints',
  'historical',
  'facilities',
];

interface CachedDataset {
  fetchedAt: number;
  statePolygon: GeoPoint[][];
  districts: DistrictInfo[];
  places: PlaceItem[];
  sources: string[];
}

let memoryCache: CachedDataset | null = null;
let inflightRefresh: Promise<CachedDataset> | null = null;

export function haversineKm(a: GeoPoint, b: GeoPoint): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const h =
    sinDLat * sinDLat +
    Math.cos((a.lat * Math.PI) / 180) *
      Math.cos((b.lat * Math.PI) / 180) *
      sinDLng * sinDLng;
  return 2 * R * Math.asin(Math.sqrt(h));
}

function pointInRing(pt: GeoPoint, ring: GeoPoint[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i].lng;
    const yi = ring[i].lat;
    const xj = ring[j].lng;
    const yj = ring[j].lat;
    const intersect =
      yi > pt.lat !== yj > pt.lat &&
      pt.lng < ((xj - xi) * (pt.lat - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function pointInPolygonRings(pt: GeoPoint, rings: GeoPoint[][]): boolean {
  for (const ring of rings) {
    if (ring.length >= 3 && pointInRing(pt, ring)) {
      return true;
    }
  }
  return false;
}

function simplifyRing(coords: number[][], maxPoints = 90): GeoPoint[] {
  if (!Array.isArray(coords) || coords.length === 0) return [];
  const step = Math.max(1, Math.floor(coords.length / maxPoints));
  const out: GeoPoint[] = [];
  for (let i = 0; i < coords.length; i += step) {
    const pair = coords[i];
    if (Array.isArray(pair) && pair.length >= 2) {
      out.push({ lat: Number(pair[1]), lng: Number(pair[0]) });
    }
  }
  return out;
}

function extractGeoJsonRings(geojson: {
  type?: string;
  coordinates?: unknown;
}): GeoPoint[][] {
  if (!geojson || !geojson.coordinates) return [];
  if (geojson.type === 'Polygon') {
    const rings = geojson.coordinates as number[][][];
    if (rings[0]) return [simplifyRing(rings[0], 110)];
  }
  if (geojson.type === 'MultiPolygon') {
    const polys = geojson.coordinates as number[][][][];
    return polys
      .map((poly) => (poly[0] ? simplifyRing(poly[0], 70) : []))
      .filter((r) => r.length >= 3);
  }
  return [];
}

async function fetchJsonWithTimeout<T>(
  url: string,
  options: RequestInit = {},
  timeoutMs = 10000
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'application/json',
        ...(options.headers || {}),
      },
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} from ${url}`);
    }
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

interface NominatimResult {
  lat: string;
  lon: string;
  display_name: string;
  boundingbox: [string, string, string, string];
  geojson?: { type?: string; coordinates?: unknown };
}

function emptyCategoryCounts(): Record<LayerCategory, number> {
  return {
    attractions: 0,
    lakes: 0,
    temples: 0,
    trekking: 0,
    hotels: 0,
    viewpoints: 0,
    historical: 0,
    facilities: 0,
  };
}

async function fetchUttarakhandBoundaries(): Promise<{
  statePolygon: GeoPoint[][];
  districts: DistrictInfo[];
}> {
  let statePolygon: GeoPoint[][] = [];
  try {
    const stateRes = await fetchJsonWithTimeout<NominatimResult[]>(
      'https://nominatim.openstreetmap.org/search?q=Uttarakhand,India&format=json&polygon_geojson=1&limit=1',
      {},
      10000
    );
    if (stateRes[0]?.geojson) {
      statePolygon = extractGeoJsonRings(stateRes[0].geojson);
    }
  } catch (err) {
    console.warn('State boundary Nominatim lookup failed:', err);
  }

  const districts: DistrictInfo[] = [];
  const fetchOneDistrict = async (districtName: string): Promise<DistrictInfo | null> => {
    const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(
      `${districtName} district, Uttarakhand, India`
    )}&format=json&polygon_geojson=1&limit=1`;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const results = await fetchJsonWithTimeout<NominatimResult[]>(url, {}, 9000);
        const hit = results[0];
        if (!hit) return null;
        const polygon = hit.geojson ? extractGeoJsonRings(hit.geojson) : [];
        const bb = hit.boundingbox;
        return {
          name: districtName,
          center: { lat: parseFloat(hit.lat), lng: parseFloat(hit.lon) },
          boundingbox: [
            parseFloat(bb[0]),
            parseFloat(bb[1]),
            parseFloat(bb[2]),
            parseFloat(bb[3]),
          ] as [number, number, number, number],
          polygon,
          totalPlaces: 0,
          categoryCounts: emptyCategoryCounts(),
        } satisfies DistrictInfo;
      } catch {
        await new Promise((r) => setTimeout(r, 400));
      }
    }
    return null;
  };

  for (let i = 0; i < UTTARAKHAND_DISTRICTS.length; i += 2) {
    const batch = UTTARAKHAND_DISTRICTS.slice(i, i + 2);
    const settled = await Promise.all(batch.map(fetchOneDistrict));
    for (const d of settled) {
      if (d) districts.push(d);
    }
    await new Promise((r) => setTimeout(r, 200));
  }

  return { statePolygon, districts };
}

interface OverpassElement {
  type: 'node' | 'way' | 'relation';
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
  geometry?: Array<{ lat: number; lon: number }>;
  members?: Array<{
    type: string;
    geometry?: Array<{ lat: number; lon: number }>;
  }>;
}

async function querySingleOverpassTreks(): Promise<OverpassElement[]> {
  const query = `[out:json][timeout:10];
    (
      relation["route"~"hiking|foot"](28.72,77.57,31.46,81.05)["name"];
      way["highway"="path"]["sac_scale"](28.72,77.57,31.46,81.05)["name"];
    );
    out geom 35;`;
  try {
    const json = await fetchJsonWithTimeout<{ elements?: OverpassElement[] }>(
      'https://overpass.kumi.systems/api/interpreter',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: `data=${encodeURIComponent(query)}`,
      },
      10000
    );
    return Array.isArray(json.elements) ? json.elements : [];
  } catch {
    return [];
  }
}

interface PhotonResponse {
  features?: Array<{
    geometry?: { coordinates?: [number, number] };
    properties?: {
      osm_id?: number;
      osm_type?: string;
      osm_key?: string;
      osm_value?: string;
      name?: string;
      state?: string;
      county?: string;
      city?: string;
      street?: string;
      district?: string;
    };
  }>;
}

async function fetchPhotonBatch(): Promise<PlaceItem[]> {
  const results: PlaceItem[] = [];
  for (let i = 0; i < PHOTON_QUERIES.length; i += 2) {
    const batch = PHOTON_QUERIES.slice(i, i + 2);
    const settled = await Promise.allSettled(
      batch.map(async (q) => {
        const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(
          q.query
        )}&bbox=77.57,28.72,81.05,31.46&limit=${q.limit}`;
        const json = await fetchJsonWithTimeout<PhotonResponse>(url, {}, 7000);
        const items: PlaceItem[] = [];
        for (const f of json.features || []) {
          const props = f.properties;
          const coords = f.geometry?.coordinates;
          if (!props?.name || !coords || coords.length < 2) continue;
          if (props.state && !props.state.toLowerCase().includes('uttarakhand')) continue;

          const lng = coords[0];
          const lat = coords[1];
          const cat = q.forcedCat || classifyPhotonProps(props.osm_key, props.osm_value, props.name);
          const locality = [props.street, props.city, props.county].filter(Boolean).join(', ');
          const tagLabel = [props.osm_key, props.osm_value]
            .filter(Boolean)
            .join(': ')
            .replace(/_/g, ' ');
          items.push({
            id: `osm-${props.osm_type || 'N'}-${props.osm_id || `${lat}-${lng}`}`,
            name: props.name,
            category: cat,
            district: 'Unknown',
            lat,
            lng,
            description: `${props.name}${tagLabel ? ` (${tagLabel})` : ''}${
              locality ? ` located in ${locality}` : ''
            }, Uttarakhand.`,
            osmId: props.osm_id ? `${props.osm_type || 'N'}/${props.osm_id}` : undefined,
            source: 'OpenStreetMap',
            tags: {
              ...(props.osm_key ? { osm_key: props.osm_key } : {}),
              ...(props.osm_value ? { osm_value: props.osm_value } : {}),
              ...(props.county ? { county: props.county } : {}),
            },
          });
        }
        return items;
      })
    );
    for (const r of settled) {
      if (r.status === 'fulfilled') results.push(...r.value);
    }
  }
  return results;
}

function classifyPhotonProps(
  osmKey?: string,
  osmValue?: string,
  name = ''
): LayerCategory {
  const n = name.toLowerCase();
  if (osmKey === 'tourism') {
    if (osmValue === 'hotel' || osmValue === 'resort' || osmValue === 'guest_house') return 'hotels';
    if (osmValue === 'viewpoint') return 'viewpoints';
    if (osmValue === 'museum') return 'historical';
    return 'attractions';
  }
  if (osmKey === 'historic') return 'historical';
  if (osmKey === 'natural') {
    if (osmValue === 'peak') return 'viewpoints';
    if (osmValue === 'water') return 'lakes';
  }
  if (osmKey === 'amenity') {
    if (osmValue === 'place_of_worship') return 'temples';
    if (['hospital', 'clinic', 'fuel', 'bus_station', 'pharmacy'].includes(osmValue || '')) {
      return 'facilities';
    }
  }
  if (/\b(lake|tal|taal|kund)\b/.test(n)) return 'lakes';
  if (/\b(temple|mandir|ashram|dham|devi|mahadev)\b/.test(n)) return 'temples';
  if (/\b(trek|trail|bugyal|pass)\b/.test(n)) return 'trekking';
  if (/\b(fort|museum|palace|memorial)\b/.test(n)) return 'historical';
  if (/\b(hotel|resort|lodge|inn)\b/.test(n)) return 'hotels';
  return 'attractions';
}

function classifyWikipediaPage(
  title: string,
  desc: string,
  extract: string,
  fallbackCat: LayerCategory = 'attractions'
): LayerCategory {
  const text = `${title} ${desc} ${extract.slice(0, 240)}`.toLowerCase();
  if (/\b(lake|tal|taal|reservoir|glacial lake|oxbow lake|wetland)\b/.test(text)) {
    return 'lakes';
  }
  if (
    /\b(temple|mandir|shrine|pilgrimage|jyotirlinga|char dham|ashram|gurudwara|monastery|mosque|cathedral|church)\b/.test(
      text
    )
  ) {
    return 'temples';
  }
  if (/\b(fort|museum|palace|memorial|heritage|archaeological|colonial|monument|observatory|ruins)\b/.test(text)) {
    return 'historical';
  }
  if (/\b(trek|trekking|hiking|trail|bugyal|meadow|alpine pass|mountain pass|glacier)\b/.test(text)) {
    return 'trekking';
  }
  if (
    /\b(mountain|peak|viewpoint|summit|ridge|range)\b/.test(text) &&
    !/\b(town|city|district|village)\b/.test(desc.toLowerCase())
  ) {
    return 'viewpoints';
  }
  if (/\b(hotel|resort|lodge)\b/.test(text)) {
    return 'hotels';
  }
  return fallbackCat;
}

function isNonTourismAdminPage(title: string, desc: string): boolean {
  const d = desc.toLowerCase();
  const t = title.toLowerCase();
  return (
    d.includes('constituency') ||
    d.includes('tehsil') ||
    d.includes('railway station') ||
    d.includes('school') ||
    d.includes('college') ||
    d.includes('university') ||
    d.includes('hospital') ||
    d.includes('airport') ||
    t.includes('assembly constituency') ||
    t.includes('lok sabha') ||
    t.startsWith('list of ')
  );
}

function computeTrailLengthKm(pathPoints: GeoPoint[]): number {
  let total = 0;
  for (let i = 1; i < pathPoints.length; i++) {
    total += haversineKm(pathPoints[i - 1], pathPoints[i]);
  }
  return Math.round(total * 100) / 100;
}

function extractOsmTrailPath(el: OverpassElement): GeoPoint[] {
  const rawPts: GeoPoint[] = [];
  if (Array.isArray(el.geometry)) {
    for (const g of el.geometry) rawPts.push({ lat: g.lat, lng: g.lon });
  } else if (Array.isArray(el.members)) {
    for (const m of el.members) {
      if (Array.isArray(m.geometry)) {
        for (const g of m.geometry) rawPts.push({ lat: g.lat, lng: g.lon });
      }
    }
  }
  if (rawPts.length <= 80) return rawPts;
  const step = Math.max(1, Math.floor(rawPts.length / 80));
  const sampled = rawPts.filter((_, idx) => idx % step === 0);
  if (sampled[sampled.length - 1] !== rawPts[rawPts.length - 1]) {
    sampled.push(rawPts[rawPts.length - 1]);
  }
  return sampled;
}

interface WikiApiResponse {
  query?: {
    pages?: Record<
      string,
      {
        pageid: number;
        title: string;
        description?: string;
        extract?: string;
        thumbnail?: { source: string };
        coordinates?: Array<{ lat: number; lon: number }>;
      }
    >;
  };
}

function parseWikiPages(
  data: WikiApiResponse,
  fallbackCat: LayerCategory = 'attractions'
): PlaceItem[] {
  const pages = data.query?.pages ? Object.values(data.query.pages) : [];
  const items: PlaceItem[] = [];
  for (const p of pages) {
    const coord = p.coordinates?.[0];
    if (!coord) continue;
    const desc = p.description || '';
    if (isNonTourismAdminPage(p.title, desc)) continue;
    const extract = p.extract?.trim() || desc || `${p.title} in Uttarakhand, India.`;
    const category = classifyWikipediaPage(p.title, desc, extract, fallbackCat);
    items.push({
      id: `wiki-${p.pageid}`,
      name: p.title,
      category,
      district: 'Unknown',
      lat: coord.lat,
      lng: coord.lon,
      description: extract,
      imageUrl: p.thumbnail?.source,
      wikipediaTitle: p.title,
      wikipediaUrl: `https://en.wikipedia.org/wiki/${encodeURIComponent(p.title.replace(/ /g, '_'))}`,
      source: 'Wikipedia',
      tags: desc ? { summary: desc } : {},
    });
  }
  return items;
}

async function fetchWikipediaHub(hub: { name: string; lat: number; lng: number }): Promise<PlaceItem[]> {
  const url =
    `https://en.wikipedia.org/w/api.php?action=query&generator=geosearch` +
    `&ggscoord=${hub.lat}|${hub.lng}&ggsradius=10000&ggslimit=25` +
    `&prop=coordinates|pageimages|extracts|description&pithumbsize=800&exintro=1&explaintext=1&exsentences=3&format=json`;
  const data = await fetchJsonWithTimeout<WikiApiResponse>(url, {}, 8000);
  return parseWikiPages(data, 'attractions');
}

async function fetchWikipediaCategory(catTitle: string, defaultCat: LayerCategory): Promise<PlaceItem[]> {
  const url =
    `https://en.wikipedia.org/w/api.php?action=query&generator=categorymembers` +
    `&gcmtitle=${encodeURIComponent(catTitle)}&gcmlimit=45` +
    `&prop=coordinates|pageimages|extracts|description&pithumbsize=800&exintro=1&explaintext=1&exsentences=3&format=json`;
  const data = await fetchJsonWithTimeout<WikiApiResponse>(url, {}, 8000);
  return parseWikiPages(data, defaultCat);
}

async function enrichElevationsBatch(places: PlaceItem[]): Promise<void> {
  const targets = places.filter((p) => p.elevation === undefined);
  for (let i = 0; i < targets.length; i += 90) {
    const chunk = targets.slice(i, i + 90);
    const lats = chunk.map((p) => p.lat.toFixed(5)).join(',');
    const lngs = chunk.map((p) => p.lng.toFixed(5)).join(',');
    try {
      const url = `https://api.open-meteo.com/v1/elevation?latitude=${lats}&longitude=${lngs}`;
      const res = await fetchJsonWithTimeout<{ elevation?: number[] }>(url, {}, 7000);
      if (Array.isArray(res.elevation)) {
        res.elevation.forEach((ele, idx) => {
          if (typeof ele === 'number' && Number.isFinite(ele) && ele > 0 && chunk[idx]) {
            chunk[idx].elevation = Math.round(ele);
          }
        });
      }
    } catch {
      // Skip chunk if Open-Meteo momentarily unavailable
    }
  }
}

function resolveDistrict(
  pt: GeoPoint,
  districts: DistrictInfo[],
  statePolygon: GeoPoint[][]
): string | null {
  for (const d of districts) {
    if (d.polygon.length > 0 && pointInPolygonRings(pt, d.polygon)) {
      return d.name;
    }
  }
  if (statePolygon.length > 0 && pointInPolygonRings(pt, statePolygon)) {
    let bestName: string | null = null;
    let bestDist = Infinity;
    for (const d of districts) {
      const dist = haversineKm(pt, d.center);
      if (dist < bestDist) {
        bestDist = dist;
        bestName = d.name;
      }
    }
    return bestName;
  }
  return null;
}

function normalizeName(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

async function buildLiveDataset(): Promise<CachedDataset> {
  console.log('[GeoExplore] Fetching real Uttarakhand districts, Wikipedia, Photon OSM, Overpass trails & Open-Meteo elevations...');

  const wikiGeosearchPromise = (async () => {
    const allWiki: PlaceItem[] = [];
    for (let i = 0; i < WIKIPEDIA_SEARCH_HUBS.length; i += 10) {
      const batch = WIKIPEDIA_SEARCH_HUBS.slice(i, i + 10);
      const settled = await Promise.allSettled(batch.map(fetchWikipediaHub));
      for (const r of settled) {
        if (r.status === 'fulfilled') allWiki.push(...r.value);
      }
    }
    return allWiki;
  })();

  const wikiCategoriesPromise = Promise.allSettled(
    WIKIPEDIA_CATEGORIES.map((c) => fetchWikipediaCategory(c.title, c.defaultCat))
  ).then((settled) => {
    const items: PlaceItem[] = [];
    for (const r of settled) {
      if (r.status === 'fulfilled') items.push(...r.value);
    }
    return items;
  });

  const [boundariesRes, wikiGeo, wikiCat, photonItems, osmTreks] = await Promise.all([
    fetchUttarakhandBoundaries(),
    wikiGeosearchPromise,
    wikiCategoriesPromise,
    fetchPhotonBatch(),
    querySingleOverpassTreks(),
  ]);

  const { statePolygon, districts } = boundariesRes;

  const sources: string[] = [];
  if (wikiGeo.length + wikiCat.length > 0) sources.push('Wikipedia & Wikimedia Commons API');
  if (photonItems.length > 0) sources.push('OpenStreetMap Photon Search');
  if (osmTreks.length > 0) sources.push('OpenStreetMap Overpass Trails');
  if (districts.length > 0) sources.push('Nominatim Administrative Boundaries');

  const placesMap = new Map<string, PlaceItem>();

  // 1. Add Wikipedia places (rich extracts & real Wikimedia Commons images)
  for (const w of [...wikiCat, ...wikiGeo]) {
    const district = resolveDistrict({ lat: w.lat, lng: w.lng }, districts, statePolygon);
    if (!district) continue;
    w.district = district;
    if (!placesMap.has(w.id)) {
      placesMap.set(w.id, w);
    }
  }

  // 2. Add OSM Overpass hiking/trekking trails with real geometry polylines
  for (const el of osmTreks) {
    const tags = el.tags || {};
    const name = tags.name || tags['name:en'];
    if (!name) continue;
    const trailPath = extractOsmTrailPath(el);
    if (trailPath.length < 2) continue;
    const startPt = trailPath[0];
    const district = resolveDistrict(startPt, districts, statePolygon);
    if (!district) continue;

    const lengthKm = computeTrailLengthKm(trailPath);
    if (lengthKm < 0.3) continue;

    const eleNum = tags.ele ? parseFloat(tags.ele) : undefined;
    const id = `osm-trek-${el.type}-${el.id}`;
    const difficulty = tags.sac_scale
      ? tags.sac_scale.replace(/_/g, ' ')
      : lengthKm > 15
      ? 'Alpine / Challenging'
      : lengthKm > 6
      ? 'Moderate'
      : 'Easy / Scenic';

    placesMap.set(id, {
      id,
      name,
      category: 'trekking',
      district,
      lat: startPt.lat,
      lng: startPt.lng,
      elevation: Number.isFinite(eleNum) ? eleNum : undefined,
      description:
        tags.description ||
        `Mapped ${lengthKm} km hiking route in ${district} district, Uttarakhand.`,
      osmId: `${el.type}/${el.id}`,
      wikipediaTitle: tags.wikipedia?.replace(/^en:/, ''),
      source: 'OpenStreetMap',
      tags,
      trailPath,
      trailLengthKm: lengthKm,
      difficulty,
    });
  }

  // 3. Add Photon OSM places (hotels, viewpoints, peaks, historical, lakes, temples, facilities)
  const existingList = Array.from(placesMap.values());
  for (const item of photonItems) {
    const district = resolveDistrict({ lat: item.lat, lng: item.lng }, districts, statePolygon);
    if (!district) continue;
    item.district = district;

    const norm = normalizeName(item.name);
    const matched = existingList.find(
      (ex) =>
        haversineKm({ lat: item.lat, lng: item.lng }, { lat: ex.lat, lng: ex.lng }) < 1.0 &&
        (normalizeName(ex.name) === norm ||
          normalizeName(ex.name).includes(norm) ||
          norm.includes(normalizeName(ex.name)))
    );
    if (matched) {
      if (item.osmId && !matched.osmId) matched.osmId = item.osmId;
      matched.source = 'OpenStreetMap + Wikipedia';
      continue;
    }

    if (!placesMap.has(item.id)) {
      placesMap.set(item.id, item);
    }
  }

  // Deduplicate by normalized name + district
  const finalPlaces: PlaceItem[] = [];
  const seenKeys = new Set<string>();
  for (const p of placesMap.values()) {
    const key = `${normalizeName(p.name)}:${p.district}`;
    if (seenKeys.has(key)) continue;
    seenKeys.add(key);
    finalPlaces.push(p);
  }

  // 4. Batch-enrich REAL terrain elevations (m ASL) via Open-Meteo Elevation API
  await enrichElevationsBatch(finalPlaces);

  // 5. Compute exact real district aggregates
  for (const d of districts) {
    d.categoryCounts = emptyCategoryCounts();
    d.totalPlaces = 0;
    d.highestElevation = undefined;
  }
  const districtMap = new Map(districts.map((d) => [d.name, d]));
  for (const p of finalPlaces) {
    const d = districtMap.get(p.district);
    if (!d) continue;
    d.categoryCounts[p.category] += 1;
    if (p.category !== 'facilities') {
      d.totalPlaces += 1;
    }
    if (p.elevation && (!d.highestElevation || p.elevation > d.highestElevation)) {
      d.highestElevation = p.elevation;
    }
  }

  const dataset: CachedDataset = {
    fetchedAt: Date.now(),
    statePolygon,
    districts,
    places: finalPlaces,
    sources,
  };

  try {
    fs.mkdirSync(CACHE_DIR, { recursive: true });
    fs.writeFileSync(CACHE_FILE, JSON.stringify(dataset), 'utf-8');
  } catch (err) {
    console.warn('Unable to write cache file:', err);
  }

  console.log(
    `[GeoExplore] Live dataset built: ${finalPlaces.length} real locations across ${districts.length} districts.`
  );
  return dataset;
}

export async function getDataset(forceRefresh = false): Promise<CachedDataset> {
  if (!forceRefresh && memoryCache && Date.now() - memoryCache.fetchedAt < CACHE_TTL_MS) {
    return memoryCache;
  }

  if (!forceRefresh && !memoryCache && fs.existsSync(CACHE_FILE)) {
    try {
      const raw = fs.readFileSync(CACHE_FILE, 'utf-8');
      const parsed = JSON.parse(raw) as CachedDataset;
      if (parsed.places?.length > 20 && Date.now() - parsed.fetchedAt < CACHE_TTL_MS) {
        memoryCache = parsed;
        return parsed;
      }
    } catch {
      // Ignore corrupt cache and re-fetch live
    }
  }

  if (inflightRefresh) {
    return inflightRefresh;
  }

  inflightRefresh = buildLiveDataset()
    .then((ds) => {
      memoryCache = ds;
      return ds;
    })
    .finally(() => {
      inflightRefresh = null;
    });

  return inflightRefresh;
}

function wmoWeatherLabel(code: number): string {
  if (code === 0) return 'Clear Sky';
  if (code <= 3) return 'Partly Cloudy';
  if (code === 45 || code === 48) return 'Mountain Fog';
  if (code >= 51 && code <= 57) return 'Light Drizzle';
  if (code >= 61 && code <= 67) return 'Rain Showers';
  if (code >= 71 && code <= 77) return 'Snowfall';
  if (code >= 80 && code <= 82) return 'Rain Squalls';
  if (code >= 85 && code <= 86) return 'Snow Showers';
  if (code >= 95) return 'Thunderstorm';
  return 'Alpine Conditions';
}

export async function fetchLiveWeather(lat: number, lng: number): Promise<LiveWeather | null> {
  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current=temperature_2m,weather_code,wind_speed_10m`;
    const data = await fetchJsonWithTimeout<{
      elevation?: number;
      current?: {
        temperature_2m: number;
        weather_code: number;
        wind_speed_10m: number;
      };
    }>(url, {}, 6000);
    if (!data.current) return null;
    return {
      temperatureC: data.current.temperature_2m,
      windSpeedKmh: data.current.wind_speed_10m,
      weatherCode: data.current.weather_code,
      weatherLabel: wmoWeatherLabel(data.current.weather_code),
      elevationMeters: typeof data.elevation === 'number' ? Math.round(data.elevation) : undefined,
      fetchedAt: new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

async function fetchWikimediaGalleryAndSummary(place: PlaceItem): Promise<{
  description?: string;
  imageUrl?: string;
  wikipediaUrl?: string;
  images: string[];
}> {
  const images: string[] = [];
  if (place.imageUrl) images.push(place.imageUrl);
  let description: string | undefined;
  let imageUrl: string | undefined;
  let wikipediaUrl: string | undefined;

  const titleToQuery = place.wikipediaTitle || place.name;
  try {
    const summaryUrl = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(
      titleToQuery.replace(/ /g, '_')
    )}`;
    const sum = await fetchJsonWithTimeout<{
      extract?: string;
      thumbnail?: { source: string };
      originalimage?: { source: string };
      content_urls?: { desktop?: { page?: string } };
      coordinates?: { lat: number; lon: number };
    }>(summaryUrl, {}, 5000);
    const coordOk =
      !sum.coordinates ||
      haversineKm(
        { lat: place.lat, lng: place.lng },
        { lat: sum.coordinates.lat, lng: sum.coordinates.lon }
      ) < 25;
    if (coordOk && sum.extract) {
      description = sum.extract;
      imageUrl = sum.thumbnail?.source || sum.originalimage?.source;
      wikipediaUrl = sum.content_urls?.desktop?.page;
      if (imageUrl && !images.includes(imageUrl)) images.push(imageUrl);
    }
  } catch {
    // Ignore
  }

  try {
    const commonsUrl =
      `https://commons.wikimedia.org/w/api.php?action=query&generator=geosearch` +
      `&ggscoord=${place.lat}|${place.lng}&ggsradius=2500&ggsnamespace=6&ggslimit=6` +
      `&prop=imageinfo&iiprop=url|mime&iiurlwidth=800&format=json`;
    const commons = await fetchJsonWithTimeout<{
      query?: {
        pages?: Record<
          string,
          {
            imageinfo?: Array<{ thumburl?: string; url?: string; mime?: string }>;
          }
        >;
      };
    }>(commonsUrl, {}, 5500);
    const pages = commons.query?.pages ? Object.values(commons.query.pages) : [];
    for (const pg of pages) {
      const info = pg.imageinfo?.[0];
      if (info?.mime?.startsWith('image/') && (info.thumburl || info.url)) {
        const src = info.thumburl || info.url!;
        if (!images.includes(src) && images.length < 5) {
          images.push(src);
        }
      }
    }
  } catch {
    // Ignore
  }

  return { description, imageUrl, wikipediaUrl, images };
}

export async function getPlaceDetails(
  id: string,
  radiusKm = 20
): Promise<PlaceDetailResponse | null> {
  const dataset = await getDataset();
  const place = dataset.places.find((p) => p.id === id);
  if (!place) return null;

  const [weather, wikiEnrich] = await Promise.all([
    fetchLiveWeather(place.lat, place.lng),
    fetchWikimediaGalleryAndSummary(place),
  ]);

  const enrichedPlace: PlaceItem = {
    ...place,
    description: wikiEnrich.description || place.description,
    imageUrl: place.imageUrl || wikiEnrich.imageUrl || wikiEnrich.images[0],
    wikipediaUrl: place.wikipediaUrl || wikiEnrich.wikipediaUrl,
    elevation: place.elevation ?? weather?.elevationMeters,
  };

  const nearbyAll: NearbyPlaceResult[] = [];
  for (const candidate of dataset.places) {
    if (candidate.id === place.id) continue;
    const dist = haversineKm(
      { lat: place.lat, lng: place.lng },
      { lat: candidate.lat, lng: candidate.lng }
    );
    if (dist <= radiusKm) {
      nearbyAll.push({
        ...candidate,
        distanceKm: Math.round(dist * 100) / 100,
      });
    }
  }
  nearbyAll.sort((a, b) => a.distanceKm - b.distanceKm);

  const nearbyAttractions = nearbyAll
    .filter((p) => p.category !== 'facilities')
    .slice(0, 12);
  const nearbyFacilities = nearbyAll
    .filter((p) => p.category === 'facilities' || p.category === 'hotels')
    .slice(0, 10);

  return {
    place: enrichedPlace,
    weather,
    nearbyAttractions,
    nearbyFacilities,
    wikimediaImages: wikiEnrich.images,
  };
}

export async function computeDashboardStats(districtFilter?: string): Promise<DashboardStats> {
  const dataset = await getDataset();
  const scopedPlaces =
    districtFilter && districtFilter !== 'All'
      ? dataset.places.filter((p) => p.district === districtFilter)
      : dataset.places;

  const categoryCounts = emptyCategoryCounts();
  let totalTrekkingKm = 0;
  let highest: DashboardStats['highestElevationPlace'] = null;

  for (const p of scopedPlaces) {
    categoryCounts[p.category] += 1;
    if (p.category === 'trekking' && p.trailLengthKm) {
      totalTrekkingKm += p.trailLengthKm;
    }
    if (p.elevation && (!highest || p.elevation > highest.elevation)) {
      highest = {
        name: p.name,
        district: p.district,
        elevation: p.elevation,
      };
    }
  }

  const totalFacilities = categoryCounts.facilities;
  const totalTourismPlaces = scopedPlaces.length - totalFacilities;

  const districtBreakdown = dataset.districts
    .map((d) => ({
      district: d.name,
      total: d.totalPlaces,
      attractions: d.categoryCounts.attractions,
      lakes: d.categoryCounts.lakes,
      temples: d.categoryCounts.temples,
      trekking: d.categoryCounts.trekking,
      hotels: d.categoryCounts.hotels,
      viewpoints: d.categoryCounts.viewpoints,
      historical: d.categoryCounts.historical,
    }))
    .sort((a, b) => b.total - a.total);

  const topElevatedPlaces = scopedPlaces
    .filter((p) => typeof p.elevation === 'number' && p.elevation > 0)
    .sort((a, b) => (b.elevation ?? 0) - (a.elevation ?? 0))
    .slice(0, 12)
    .map((p) => ({
      id: p.id,
      name: p.name,
      district: p.district,
      category: p.category,
      elevation: p.elevation!,
      lat: p.lat,
      lng: p.lng,
    }));

  const activeDistricts = new Set(
    scopedPlaces.filter((p) => p.category !== 'facilities').map((p) => p.district)
  );

  return {
    totalPlaces: scopedPlaces.length,
    totalTourismPlaces,
    totalFacilities,
    totalTrekkingKm: Math.round(totalTrekkingKm * 10) / 10,
    districtsCovered: activeDistricts.size,
    highestElevationPlace: highest,
    categoryCounts,
    districtBreakdown,
    topElevatedPlaces,
    dataSources: dataset.sources.concat(['Open-Meteo Elevation & Weather API']),
    lastUpdated: new Date(dataset.fetchedAt).toISOString(),
  };
}

export function getAllCategories(): LayerCategory[] {
  return ALL_CATEGORIES;
}
