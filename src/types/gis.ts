export type LayerCategory =
  | 'attractions'
  | 'lakes'
  | 'temples'
  | 'trekking'
  | 'hotels'
  | 'viewpoints'
  | 'historical'
  | 'facilities';

export interface GeoPoint {
  lat: number;
  lng: number;
}

export interface PlaceItem {
  id: string;
  name: string;
  category: LayerCategory;
  district: string;
  lat: number;
  lng: number;
  elevation?: number;
  description: string;
  imageUrl?: string;
  wikipediaUrl?: string;
  wikipediaTitle?: string;
  osmId?: string;
  source: 'OpenStreetMap' | 'Wikipedia' | 'OpenStreetMap + Wikipedia';
  tags: Record<string, string>;
  // For trekking routes
  trailPath?: GeoPoint[];
  trailLengthKm?: number;
  difficulty?: string;
}

export interface DistrictInfo {
  name: string;
  center: GeoPoint;
  boundingbox: [number, number, number, number]; // [south, north, west, east]
  polygon: GeoPoint[][]; // rings of coordinates for map overlay & point-in-polygon
  totalPlaces: number;
  categoryCounts: Record<LayerCategory, number>;
  highestElevation?: number;
}

export interface LiveWeather {
  temperatureC: number;
  windSpeedKmh: number;
  weatherCode: number;
  weatherLabel: string;
  elevationMeters?: number;
  fetchedAt: string;
}

export interface NearbyPlaceResult extends PlaceItem {
  distanceKm: number;
}

export interface PlaceDetailResponse {
  place: PlaceItem;
  weather: LiveWeather | null;
  nearbyAttractions: NearbyPlaceResult[];
  nearbyFacilities: NearbyPlaceResult[];
  wikimediaImages: string[];
}

export interface DashboardStats {
  totalPlaces: number;
  totalTourismPlaces: number;
  totalFacilities: number;
  totalTrekkingKm: number;
  districtsCovered: number;
  highestElevationPlace: {
    name: string;
    district: string;
    elevation: number;
  } | null;
  categoryCounts: Record<LayerCategory, number>;
  districtBreakdown: Array<{
    district: string;
    total: number;
    attractions: number;
    lakes: number;
    temples: number;
    trekking: number;
    hotels: number;
    viewpoints: number;
    historical: number;
  }>;
  topElevatedPlaces: Array<{
    id: string;
    name: string;
    district: string;
    category: LayerCategory;
    elevation: number;
    lat: number;
    lng: number;
  }>;
  dataSources: string[];
  lastUpdated: string;
}
