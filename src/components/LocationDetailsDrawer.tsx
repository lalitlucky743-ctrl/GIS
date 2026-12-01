import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useMapsLibrary } from '@vis.gl/react-google-maps';
import {
  X,
  Navigation,
  ExternalLink,
  Thermometer,
  Wind,
  Mountain,
  MapPin,
  Star,
  Route as RouteIcon,
  Building2,
  Compass,
} from 'lucide-react';
import type {
  NearbyPlaceResult,
  PlaceDetailResponse,
  PlaceItem,
} from '../types/gis';
import { LAYER_META_MAP } from '../constants/layers';
import { getCategoryIcon } from './ExploreSidebar';

interface LocationDetailsDrawerProps {
  place: PlaceItem | null;
  onClose: () => void;
  onSelectPlace: (place: PlaceItem) => void;
  onSetRouteOrigin: (place: PlaceItem) => void;
  onSetRouteDestination: (place: PlaceItem) => void;
}

interface GooglePlaceInfo {
  rating?: number;
  userRatingCount?: number;
  googleMapsURI?: string;
  editorialSummary?: string;
  photoUrl?: string;
}

export const LocationDetailsDrawer: React.FC<LocationDetailsDrawerProps> = ({
  place,
  onClose,
  onSelectPlace,
  onSetRouteOrigin,
  onSetRouteDestination,
}) => {
  const placesLib = useMapsLibrary('places');
  const [details, setDetails] = useState<PlaceDetailResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [radiusKm, setRadiusKm] = useState<number>(15);
  const [nearbyTab, setNearbyTab] = useState<'attractions' | 'facilities'>('attractions');
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [googleInfo, setGoogleInfo] = useState<GooglePlaceInfo | null>(null);
  const [googleLoading, setGoogleLoading] = useState(false);

  useEffect(() => {
    if (!place) {
      setDetails(null);
      setGoogleInfo(null);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setActiveImageIdx(0);
    setFailedImages({});
    setGoogleInfo(null);

    fetch(`/api/places/${encodeURIComponent(place.id)}/details?radiusKm=${radiusKm}`)
      .then(async (res) => {
        if (!res.ok) throw new Error('Failed to load place details');
        return (await res.json()) as PlaceDetailResponse;
      })
      .then((data) => {
        if (!cancelled) {
          setDetails(data);
        }
      })
      .catch((err) => {
        console.error('Error loading details:', err);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [place?.id, radiusKm]);

  const handleFetchGooglePlace = async () => {
    if (!place || !placesLib) return;
    setGoogleLoading(true);
    try {
      const { places: found } = await placesLib.Place.searchByText({
        textQuery: `${place.name} ${place.district} Uttarakhand`,
        fields: [
          'displayName',
          'rating',
          'userRatingCount',
          'googleMapsURI',
          'editorialSummary',
          'photos',
        ],
        locationBias: {
          center: { lat: place.lat, lng: place.lng },
          radius: 8000,
        },
        maxResultCount: 1,
      });

      const hit = found?.[0];
      if (hit) {
        let photoUrl: string | undefined;
        if (hit.photos && hit.photos.length > 0) {
          photoUrl = hit.photos[0].getURI({ maxWidth: 800 });
        }
        setGoogleInfo({
          rating: hit.rating ?? undefined,
          userRatingCount: hit.userRatingCount ?? undefined,
          googleMapsURI: hit.googleMapsURI ?? undefined,
          editorialSummary: hit.editorialSummary ?? undefined,
          photoUrl,
        });
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      if (
        msg.includes('RESOURCE_EXHAUSTED') ||
        msg.includes('OVER_QUERY_LIMIT') ||
        msg.includes('429')
      ) {
        window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
      }
      console.error('Places API searchByText error:', err);
    } finally {
      setGoogleLoading(false);
    }
  };

  const displayPlace = details?.place || place;
  const meta = displayPlace ? LAYER_META_MAP[displayPlace.category] : null;
  const images = [
    ...(googleInfo?.photoUrl ? [googleInfo.photoUrl] : []),
    ...(details?.wikimediaImages || (place?.imageUrl ? [place.imageUrl] : [])),
  ].filter((url, idx, arr) => arr.indexOf(url) === idx && !failedImages[url]);

  const currentImg = images[activeImageIdx] || images[0];
  const nearbyList: NearbyPlaceResult[] =
    nearbyTab === 'attractions'
      ? details?.nearbyAttractions || []
      : details?.nearbyFacilities || [];

  return (
    <AnimatePresence>
      {place && displayPlace && meta && (
        <motion.aside
          key={place.id}
          initial={{ x: 420, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          exit={{ x: 420, opacity: 0 }}
          transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
          aria-label={`Location details for ${displayPlace.name}`}
          className="w-full sm:w-[400px] lg:w-[420px] h-full bg-white border-l border-slate-200 flex flex-col shrink-0 z-30 overflow-hidden shadow-lg sm:shadow-none absolute sm:relative right-0 top-0 bottom-0"
        >
          {/* Media Header */}
          <div className="relative h-52 bg-slate-900 shrink-0 overflow-hidden">
            {currentImg ? (
              <img
                src={currentImg}
                alt={displayPlace.name}
                referrerPolicy="no-referrer"
                onError={() =>
                  setFailedImages((prev) => ({ ...prev, [currentImg]: true }))
                }
                className="w-full h-full object-cover"
              />
            ) : (
              <div
                className="w-full h-full flex flex-col items-center justify-center p-6 text-center"
                style={{
                  background: `linear-gradient(135deg, #0f172a 0%, ${meta.borderColor} 100%)`,
                }}
              >
                <div className="w-12 h-12 rounded-full bg-white/10 flex items-center justify-center text-white mb-2">
                  {getCategoryIcon(displayPlace.category, 'w-6 h-6')}
                </div>
                <span className="text-xs font-medium text-white/80">
                  {meta.label} · {displayPlace.district}
                </span>
              </div>
            )}

            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent pointer-events-none" />

            <button
              type="button"
              onClick={onClose}
              aria-label="Close location details"
              className="absolute top-3 right-3 w-9 h-9 rounded-full bg-black/50 hover:bg-black/75 text-white flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <X className="w-4 h-4" />
            </button>

            {images.length > 1 && (
              <div className="absolute top-3 left-3 flex items-center gap-1.5">
                {images.map((imgUrl, idx) => (
                  <button
                    key={imgUrl}
                    type="button"
                    onClick={() => setActiveImageIdx(idx)}
                    aria-label={`View image ${idx + 1}`}
                    className={`w-2 h-2 rounded-full transition-all ${
                      idx === activeImageIdx ? 'bg-white w-5' : 'bg-white/50 hover:bg-white/80'
                    }`}
                  />
                ))}
              </div>
            )}

            <div className="absolute bottom-3 left-4 right-4 text-white">
              <div className="flex items-center gap-1.5 text-[11px] text-white/85 mb-0.5">
                <span>{meta.label}</span>
                <span aria-hidden="true">·</span>
                <span>{displayPlace.district} District</span>
              </div>
              <h2 className="font-display text-lg font-bold leading-tight line-clamp-2">
                {displayPlace.name}
              </h2>
            </div>
          </div>

          {/* Scrollable Details Body */}
          <div className="flex-1 overflow-y-auto divide-y divide-slate-200">
            {/* Key GIS Metrics & Actions */}
            <div className="p-4 space-y-4">
              {/* Unboxed GIS Coordinates & Elevation */}
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-2.5 bg-slate-50 rounded-lg border border-slate-200/80">
                  <div className="text-[11px] text-slate-500">Coordinates</div>
                  <div className="font-mono text-xs font-medium text-slate-900 tabular-nums mt-0.5">
                    {displayPlace.lat.toFixed(4)}°N, {displayPlace.lng.toFixed(4)}°E
                  </div>
                </div>
                <div className="p-2.5 bg-slate-50 rounded-lg border border-slate-200/80">
                  <div className="text-[11px] text-slate-500">
                    {displayPlace.trailLengthKm ? 'Trail Length' : 'Elevation (ASL)'}
                  </div>
                  <div className="font-mono text-xs font-medium text-slate-900 tabular-nums mt-0.5 flex items-center gap-1.5">
                    <Mountain className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                    {displayPlace.trailLengthKm
                      ? `${displayPlace.trailLengthKm} km`
                      : displayPlace.elevation
                      ? `${displayPlace.elevation.toLocaleString()} m`
                      : 'Fetching...'}
                  </div>
                </div>
              </div>

              {/* Live Weather Strip (Open-Meteo) */}
              {details?.weather && (
                <div className="flex items-center justify-between px-3 py-2.5 bg-slate-50 rounded-lg border border-slate-200/80 text-xs">
                  <div className="flex items-center gap-2 text-slate-800 font-medium">
                    <Thermometer className="w-4 h-4 text-amber-600" aria-hidden="true" />
                    <span className="font-mono tabular-nums">
                      {details.weather.temperatureC}°C
                    </span>
                    <span className="text-slate-400" aria-hidden="true">·</span>
                    <span>{details.weather.weatherLabel}</span>
                  </div>
                  <div className="flex items-center gap-1 text-slate-500 font-mono tabular-nums">
                    <Wind className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{details.weather.windSpeedKmh} km/h</span>
                  </div>
                </div>
              )}

              {/* Route Action Buttons */}
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => onSetRouteDestination(displayPlace)}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap"
                >
                  <Navigation className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Directions Here</span>
                </button>
                <button
                  type="button"
                  onClick={() => onSetRouteOrigin(displayPlace)}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-white hover:bg-slate-50 text-slate-800 border border-slate-200 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap"
                >
                  <RouteIcon className="w-3.5 h-3.5 text-slate-600" aria-hidden="true" />
                  <span>Start Route Here</span>
                </button>
              </div>

              {/* Description */}
              <div className="space-y-2">
                <h3 className="text-xs font-semibold text-slate-900">About this location</h3>
                <p className="text-xs leading-relaxed text-slate-600">
                  {googleInfo?.editorialSummary || displayPlace.description}
                </p>

                {displayPlace.difficulty && (
                  <div className="text-xs text-slate-600">
                    <span className="font-medium text-slate-800">Trail Grade: </span>
                    <span>{displayPlace.difficulty}</span>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-3 pt-1 text-xs">
                  {displayPlace.wikipediaUrl && (
                    <a
                      href={displayPlace.wikipediaUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-emerald-700 hover:text-emerald-800 hover:underline"
                    >
                      <span>Wikipedia Article</span>
                      <ExternalLink className="w-3 h-3" aria-hidden="true" />
                    </a>
                  )}
                  {googleInfo?.googleMapsURI ? (
                    <a
                      href={googleInfo.googleMapsURI}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-slate-700 hover:text-slate-900 hover:underline"
                    >
                      <span>Open in Google Maps</span>
                      <ExternalLink className="w-3 h-3" aria-hidden="true" />
                    </a>
                  ) : (
                    placesLib && (
                      <button
                        type="button"
                        onClick={handleFetchGooglePlace}
                        disabled={googleLoading}
                        className="inline-flex items-center gap-1 font-medium text-slate-700 hover:text-emerald-700 disabled:opacity-50"
                      >
                        <Star className="w-3 h-3 text-amber-500" aria-hidden="true" />
                        <span>
                          {googleLoading ? 'Loading Places info...' : 'Check Google Places Rating'}
                        </span>
                      </button>
                    )
                  )}
                </div>

                {googleInfo?.rating && (
                  <div className="flex items-center gap-2 text-xs text-slate-700 pt-1">
                    <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" aria-hidden="true" />
                    <span className="font-mono font-semibold tabular-nums">
                      {googleInfo.rating.toFixed(1)}
                    </span>
                    {googleInfo.userRatingCount && (
                      <span className="text-slate-500 font-mono tabular-nums">
                        ({googleInfo.userRatingCount.toLocaleString()} Google reviews)
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* Source attribution */}
              <div className="text-[11px] text-slate-400">
                Data Source: {displayPlace.source}
              </div>
            </div>

            {/* Nearby Places & Facilities */}
            <div className="p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold text-slate-900">
                  Nearby Places & Facilities
                </h3>
                <select
                  aria-label="Nearby search radius"
                  value={radiusKm}
                  onChange={(e) => setRadiusKm(Number(e.target.value))}
                  className="text-xs bg-slate-50 border border-slate-200 rounded-md px-2 py-1 text-slate-700 font-mono tabular-nums"
                >
                  <option value={5}>Within 5 km</option>
                  <option value={15}>Within 15 km</option>
                  <option value={30}>Within 30 km</option>
                  <option value={50}>Within 50 km</option>
                </select>
              </div>

              {/* Segmented Tabs */}
              <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
                <button
                  type="button"
                  onClick={() => setNearbyTab('attractions')}
                  className={`flex items-center justify-center gap-1.5 py-1.5 px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    nearbyTab === 'attractions'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Compass className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Attractions ({details?.nearbyAttractions.length ?? 0})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setNearbyTab('facilities')}
                  className={`flex items-center justify-center gap-1.5 py-1.5 px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    nearbyTab === 'facilities'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Building2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Facilities & Stays ({details?.nearbyFacilities.length ?? 0})</span>
                </button>
              </div>

              {loading ? (
                <div className="space-y-2">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <div key={i} className="h-12 bg-slate-100 rounded-lg animate-pulse" />
                  ))}
                </div>
              ) : nearbyList.length === 0 ? (
                <div className="py-6 text-center text-xs text-slate-500">
                  <MapPin className="w-5 h-5 text-slate-300 mx-auto mb-1.5" aria-hidden="true" />
                  No {nearbyTab === 'attractions' ? 'attractions' : 'facilities'} indexed within{' '}
                  {radiusKm} km. Try expanding the radius to 30 km or 50 km.
                </div>
              ) : (
                <div className="space-y-1.5">
                  {nearbyList.map((item) => {
                    const itemMeta = LAYER_META_MAP[item.category];
                    return (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-2 p-2.5 rounded-lg border border-slate-200/80 hover:border-slate-300 hover:bg-slate-50 transition-colors"
                      >
                        <button
                          type="button"
                          onClick={() => onSelectPlace(item)}
                          className="min-w-0 flex-1 text-left"
                        >
                          <div className="text-xs font-semibold text-slate-900 truncate">
                            {item.name}
                          </div>
                          <div className="flex items-center gap-1.5 text-[11px] text-slate-500 mt-0.5">
                            <span style={{ color: itemMeta.color }}>{itemMeta.shortLabel}</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">{item.distanceKm} km away</span>
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onSetRouteOrigin(displayPlace);
                            onSetRouteDestination(item);
                          }}
                          title={`Route from ${displayPlace.name} to ${item.name}`}
                          aria-label={`Route to ${item.name}`}
                          className="w-8 h-8 shrink-0 inline-flex items-center justify-center rounded-lg text-emerald-700 hover:bg-emerald-50 transition-colors"
                        >
                          <Navigation className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
};
