/// <reference types="google.maps" />
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Map as GoogleMap,
  AdvancedMarker,
  InfoWindow,
  useMap,
  useMapsLibrary,
  useAdvancedMarkerRef,
} from '@vis.gl/react-google-maps';
import { RotateCcw, Layers as LayersIcon } from 'lucide-react';
import type { DistrictInfo, PlaceItem } from '../types/gis';
import { LAYER_META_MAP } from '../constants/layers';
import type {
  ComputedRouteSummary,
  TravelModeOption,
} from './RoutePlannerDrawer';

const UTTARAKHAND_CENTER = { lat: 30.0668, lng: 79.0193 };
const UTTARAKHAND_ZOOM = 8;

type MapTypeOption = 'terrain' | 'roadmap' | 'satellite' | 'hybrid';

interface UttarakhandMapProps {
  places: PlaceItem[];
  districts: DistrictInfo[];
  statePolygon: Array<Array<{ lat: number; lng: number }>>;
  selectedDistrict: string;
  selectedPlace: PlaceItem | null;
  onSelectPlace: (place: PlaceItem | null) => void;
  routeOrigin: PlaceItem | null;
  routeDestination: PlaceItem | null;
  travelMode: TravelModeOption;
  onRouteComputed: (summary: ComputedRouteSummary | null) => void;
  onRouteLoadingChange: (loading: boolean) => void;
  onRouteError: (error: string | null) => void;
  showTreksLayer: boolean;
}

const PlaceMarkerItem: React.FC<{
  place: PlaceItem;
  isSelected: boolean;
  isRouteEnd: 'origin' | 'destination' | null;
  onSelect: (place: PlaceItem) => void;
}> = React.memo(({ place, isSelected, isRouteEnd, onSelect }) => {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const [infoOpen, setInfoOpen] = useState(false);
  const meta = LAYER_META_MAP[place.category];

  useEffect(() => {
    if (!isSelected) {
      setInfoOpen(false);
    }
  }, [isSelected]);

  const handleClick = useCallback(() => {
    setInfoOpen(true);
    onSelect(place);
  }, [onSelect, place]);

  const pinBg =
    isRouteEnd === 'origin'
      ? '#047857'
      : isRouteEnd === 'destination'
      ? '#DC2626'
      : meta.color;

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat: place.lat, lng: place.lng }}
        title={`${place.name} (${meta.shortLabel})`}
        zIndex={isSelected || isRouteEnd ? 100 : 1}
        onClick={handleClick}
      >
        <div
          className={`flex items-center justify-center rounded-full border-2 border-white shadow-md transition-transform duration-150 cursor-pointer ${
            isSelected || isRouteEnd ? 'scale-125 ring-2 ring-slate-900/40' : 'hover:scale-110'
          }`}
          style={{
            width: isSelected || isRouteEnd ? 28 : 22,
            height: isSelected || isRouteEnd ? 28 : 22,
            backgroundColor: pinBg,
          }}
        >
          {isRouteEnd ? (
            <span className="text-[10px] font-bold text-white leading-none">
              {isRouteEnd === 'origin' ? 'A' : 'B'}
            </span>
          ) : (
            <span className="w-2 h-2 rounded-full bg-white/95" />
          )}
        </div>
      </AdvancedMarker>

      {infoOpen && marker && (
        <InfoWindow
          anchor={marker}
          maxWidth={240}
          onCloseClick={() => setInfoOpen(false)}
        >
          <div className="p-0.5 text-slate-900">
            <div className="text-[11px] font-medium" style={{ color: meta.color }}>
              {meta.shortLabel} · {place.district}
            </div>
            <div className="font-semibold text-xs mt-0.5 leading-snug">
              {place.name}
            </div>
            {place.elevation ? (
              <div className="text-[11px] text-slate-500 font-mono tabular-nums mt-0.5">
                Elevation: {place.elevation.toLocaleString()} m
              </div>
            ) : null}
          </div>
        </InfoWindow>
      )}
    </>
  );
});

const MapOverlaysAndCamera: React.FC<{
  districts: DistrictInfo[];
  statePolygon: Array<Array<{ lat: number; lng: number }>>;
  selectedDistrict: string;
  selectedPlace: PlaceItem | null;
  places: PlaceItem[];
  showTreksLayer: boolean;
  onSelectPlace: (place: PlaceItem) => void;
  resetSignal: number;
}> = ({
  districts,
  statePolygon,
  selectedDistrict,
  selectedPlace,
  places,
  showTreksLayer,
  onSelectPlace,
  resetSignal,
}) => {
  const map = useMap();
  const polygonsRef = useRef<google.maps.Polygon[]>([]);
  const trekLinesRef = useRef<google.maps.Polyline[]>([]);

  // Draw District & State Boundary Polygons
  useEffect(() => {
    if (!map) return;

    polygonsRef.current.forEach((p) => p.setMap(null));
    polygonsRef.current = [];

    if (selectedDistrict === 'All') {
      // Draw subtle outline of Uttarakhand state + light district borders
      if (statePolygon.length > 0) {
        const statePoly = new google.maps.Polygon({
          paths: statePolygon,
          strokeColor: '#0F172A',
          strokeOpacity: 0.45,
          strokeWeight: 2,
          fillColor: '#059669',
          fillOpacity: 0.03,
          clickable: false,
          map,
        });
        polygonsRef.current.push(statePoly);
      }

      districts.forEach((d) => {
        if (d.polygon.length === 0) return;
        const poly = new google.maps.Polygon({
          paths: d.polygon,
          strokeColor: '#475569',
          strokeOpacity: 0.35,
          strokeWeight: 1,
          fillOpacity: 0,
          clickable: false,
          map,
        });
        polygonsRef.current.push(poly);
      });
    } else {
      const target = districts.find((d) => d.name === selectedDistrict);
      if (target && target.polygon.length > 0) {
        const poly = new google.maps.Polygon({
          paths: target.polygon,
          strokeColor: '#059669',
          strokeOpacity: 0.85,
          strokeWeight: 2.5,
          fillColor: '#059669',
          fillOpacity: 0.08,
          clickable: false,
          map,
        });
        polygonsRef.current.push(poly);

        const [south, north, west, east] = target.boundingbox;
        const bounds = new google.maps.LatLngBounds(
          { lat: south, lng: west },
          { lat: north, lng: east }
        );
        map.fitBounds(bounds, 40);
      } else if (target) {
        map.panTo(target.center);
        map.setZoom(10);
      }
    }

    return () => {
      polygonsRef.current.forEach((p) => p.setMap(null));
      polygonsRef.current = [];
    };
  }, [map, districts, statePolygon, selectedDistrict]);

  // Draw Real Trekking Trail Polylines
  useEffect(() => {
    if (!map) return;

    trekLinesRef.current.forEach((l) => l.setMap(null));
    trekLinesRef.current = [];

    if (!showTreksLayer) return;

    const treks = places.filter(
      (p) => p.category === 'trekking' && p.trailPath && p.trailPath.length >= 2
    );

    treks.forEach((trek) => {
      const isSelected = selectedPlace?.id === trek.id;
      const line = new google.maps.Polyline({
        path: trek.trailPath,
        geodesic: true,
        strokeColor: isSelected ? '#991B1B' : '#DC2626',
        strokeOpacity: isSelected ? 1 : 0.8,
        strokeWeight: isSelected ? 5 : 3,
        zIndex: isSelected ? 50 : 10,
        map,
      });
      line.addListener('click', () => {
        onSelectPlace(trek);
      });
      trekLinesRef.current.push(line);
    });

    return () => {
      trekLinesRef.current.forEach((l) => l.setMap(null));
      trekLinesRef.current = [];
    };
  }, [map, places, showTreksLayer, selectedPlace?.id, onSelectPlace]);

  // Pan smoothly to newly selected place
  useEffect(() => {
    if (!map || !selectedPlace) return;
    if (selectedPlace.trailPath && selectedPlace.trailPath.length >= 2) {
      const bounds = new google.maps.LatLngBounds();
      selectedPlace.trailPath.forEach((pt) => bounds.extend(pt));
      map.fitBounds(bounds, 60);
    } else {
      map.panTo({ lat: selectedPlace.lat, lng: selectedPlace.lng });
      if ((map.getZoom() ?? 8) < 12) {
        map.setZoom(12);
      }
    }
  }, [map, selectedPlace]);

  // Reset full Uttarakhand view
  useEffect(() => {
    if (!map || resetSignal === 0) return;
    map.panTo(UTTARAKHAND_CENTER);
    map.setZoom(UTTARAKHAND_ZOOM);
  }, [map, resetSignal]);

  return null;
};

const RouteController: React.FC<{
  origin: PlaceItem | null;
  destination: PlaceItem | null;
  travelMode: TravelModeOption;
  onRouteComputed: (summary: ComputedRouteSummary | null) => void;
  onLoadingChange: (loading: boolean) => void;
  onError: (err: string | null) => void;
}> = ({
  origin,
  destination,
  travelMode,
  onRouteComputed,
  onLoadingChange,
  onError,
}) => {
  const map = useMap();
  const routesLib = useMapsLibrary('routes');
  const polylinesRef = useRef<google.maps.Polyline[]>([]);

  useEffect(() => {
    polylinesRef.current.forEach((p) => p.setMap(null));
    polylinesRef.current = [];
    onError(null);

    if (!map || !origin || !destination) {
      onRouteComputed(null);
      return;
    }

    let cancelled = false;
    onLoadingChange(true);

    const drawOsrmFallback = async () => {
      const res = await fetch(
        `/api/route/osrm?oLat=${origin.lat}&oLng=${origin.lng}&dLat=${destination.lat}&dLng=${destination.lng}&mode=${travelMode}`
      );
      if (!res.ok) throw new Error('Unable to compute mountain route.');
      const data = await res.json();
      const route = data.routes?.[0];
      if (!route || !route.geometry?.coordinates) {
        throw new Error('No navigable route found between these two points.');
      }

      if (cancelled) return;
      const path = (route.geometry.coordinates as number[][]).map(([lng, lat]) => ({
        lat,
        lng,
      }));
      const line = new google.maps.Polyline({
        path,
        geodesic: true,
        strokeColor: '#059669',
        strokeOpacity: 0.92,
        strokeWeight: 5,
        zIndex: 80,
        map,
      });
      polylinesRef.current.push(line);

      const bounds = new google.maps.LatLngBounds();
      path.forEach((pt) => bounds.extend(pt));
      map.fitBounds(bounds, 60);

      const rawSteps = route.legs?.[0]?.steps || [];
      const steps = rawSteps.slice(0, 25).map(
        (s: { maneuver?: { type?: string; modifier?: string }; name?: string; distance?: number }) => {
          const action = s.maneuver?.type
            ? `${s.maneuver.type.replace(/_/g, ' ')}${
                s.maneuver.modifier ? ' ' + s.maneuver.modifier : ''
              }`
            : 'Continue';
          const road = s.name ? ` onto ${s.name}` : '';
          return {
            instruction: `${action.charAt(0).toUpperCase() + action.slice(1)}${road}`,
            distanceText: s.distance ? `${(s.distance / 1000).toFixed(1)} km` : '',
          };
        }
      );

      onRouteComputed({
        distanceMeters: route.distance ?? 0,
        durationMillis: (route.duration ?? 0) * 1000,
        source: 'OSRM Mountain Trail Routing',
        steps,
      });
    };

    const runCompute = async () => {
      try {
        if (!routesLib) {
          await drawOsrmFallback();
          return;
        }

        const request = {
          origin: { lat: origin.lat, lng: origin.lng },
          destination: { lat: destination.lat, lng: destination.lng },
          travelMode,
          fields: ['path', 'distanceMeters', 'durationMillis', 'viewport', 'legs'],
        };

        const response = await (
          routesLib.Route as unknown as {
            computeRoutes: (req: unknown) => Promise<{ routes?: unknown[] }>;
          }
        ).computeRoutes(request);

        if (cancelled) return;
        const primaryRoute = response?.routes?.[0] as
          | {
              createPolylines?: () => google.maps.Polyline[];
              viewport?: google.maps.LatLngBounds;
              distanceMeters?: number;
              durationMillis?: number;
              legs?: Array<{
                steps?: Array<{
                  instructions?: string;
                  distanceMeters?: number;
                }>;
              }>;
            }
          | undefined;

        if (!primaryRoute || typeof primaryRoute.createPolylines !== 'function') {
          await drawOsrmFallback();
          return;
        }

        const newPolylines = primaryRoute.createPolylines();
        newPolylines.forEach((polyline) => {
          polyline.setOptions({
            strokeColor: '#059669',
            strokeWeight: 5,
            strokeOpacity: 0.95,
            zIndex: 80,
          });
          polyline.setMap(map);
        });
        polylinesRef.current = newPolylines;

        if (primaryRoute.viewport) {
          map.fitBounds(primaryRoute.viewport, 60);
        }

        const steps =
          primaryRoute.legs?.[0]?.steps?.slice(0, 25).map((s) => ({
            instruction: s.instructions || 'Continue along route',
            distanceText: s.distanceMeters
              ? s.distanceMeters >= 1000
                ? `${(s.distanceMeters / 1000).toFixed(1)} km`
                : `${s.distanceMeters} m`
              : '',
          })) || [];

        onRouteComputed({
          distanceMeters: primaryRoute.distanceMeters ?? 0,
          durationMillis: primaryRoute.durationMillis ?? 0,
          source: 'Google Routes API',
          steps,
        });
      } catch (err: unknown) {
        if (cancelled) return;
        const msg = err instanceof Error ? err.message : String(err);
        if (
          msg.includes('RESOURCE_EXHAUSTED') ||
          msg.includes('OVER_QUERY_LIMIT') ||
          msg.includes('429')
        ) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        try {
          await drawOsrmFallback();
        } catch (fallbackErr) {
          onError(
            fallbackErr instanceof Error
              ? fallbackErr.message
              : 'Unable to compute route between these locations.'
          );
          onRouteComputed(null);
        }
      } finally {
        if (!cancelled) onLoadingChange(false);
      }
    };

    void runCompute();

    return () => {
      cancelled = true;
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
    };
  }, [map, routesLib, origin, destination, travelMode, onRouteComputed, onLoadingChange, onError]);

  return null;
};

export const UttarakhandMap: React.FC<UttarakhandMapProps> = ({
  places,
  districts,
  statePolygon,
  selectedDistrict,
  selectedPlace,
  onSelectPlace,
  routeOrigin,
  routeDestination,
  travelMode,
  onRouteComputed,
  onRouteLoadingChange,
  onRouteError,
  showTreksLayer,
}) => {
  const [mapTypeId, setMapTypeId] = useState<MapTypeOption>('terrain');
  const [resetSignal, setResetSignal] = useState(0);

  // Limit markers rendered simultaneously if > 450 to maintain silky 60fps interaction while prioritizing selected/route pins
  const visibleMarkers = useMemo(() => {
    const pinnedIds = new Set(
      [selectedPlace?.id, routeOrigin?.id, routeDestination?.id].filter(Boolean)
    );
    const prioritized: PlaceItem[] = [];
    const rest: PlaceItem[] = [];
    for (const p of places) {
      if (pinnedIds.has(p.id)) prioritized.push(p);
      else rest.push(p);
    }
    return [...prioritized, ...rest.slice(0, 420)];
  }, [places, selectedPlace?.id, routeOrigin?.id, routeDestination?.id]);

  return (
    <div className="relative w-full h-full flex-1 bg-slate-100">
      <GoogleMap
        mapId="DEMO_MAP_ID"
        defaultCenter={UTTARAKHAND_CENTER}
        defaultZoom={UTTARAKHAND_ZOOM}
        mapTypeId={mapTypeId}
        gestureHandling="greedy"
        disableDefaultUI={false}
        streetViewControl={false}
        mapTypeControl={false}
        fullscreenControl={false}
        internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
        style={{ width: '100%', height: '100%' }}
        onClick={() => onSelectPlace(null)}
      >
        <MapOverlaysAndCamera
          districts={districts}
          statePolygon={statePolygon}
          selectedDistrict={selectedDistrict}
          selectedPlace={selectedPlace}
          places={places}
          showTreksLayer={showTreksLayer}
          onSelectPlace={onSelectPlace}
          resetSignal={resetSignal}
        />

        <RouteController
          origin={routeOrigin}
          destination={routeDestination}
          travelMode={travelMode}
          onRouteComputed={onRouteComputed}
          onLoadingChange={onRouteLoadingChange}
          onError={onRouteError}
        />

        {visibleMarkers.map((place) => {
          const isRouteEnd =
            routeOrigin?.id === place.id
              ? 'origin'
              : routeDestination?.id === place.id
              ? 'destination'
              : null;
          return (
            <PlaceMarkerItem
              key={place.id}
              place={place}
              isSelected={selectedPlace?.id === place.id}
              isRouteEnd={isRouteEnd}
              onSelect={onSelectPlace}
            />
          );
        })}
      </GoogleMap>

      {/* Bottom-Left Map Style & Reset View Bar */}
      <div className="absolute bottom-4 left-4 z-10 flex flex-wrap items-center gap-2">
        <div
          role="group"
          aria-label="Map base layer style"
          className="inline-flex items-center gap-1 p-1 bg-white/95 backdrop-blur-sm border border-slate-200 rounded-xl shadow-sm"
        >
          <LayersIcon className="w-3.5 h-3.5 text-slate-500 ml-2 mr-1" aria-hidden="true" />
          {(
            [
              { id: 'terrain', label: 'Terrain' },
              { id: 'satellite', label: 'Satellite' },
              { id: 'hybrid', label: 'Hybrid' },
              { id: 'roadmap', label: 'Roadmap' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setMapTypeId(opt.id)}
              className={`px-2.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                mapTypeId === opt.id
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setResetSignal((s) => s + 1)}
          className="inline-flex items-center gap-1.5 px-3 py-2 bg-white/95 backdrop-blur-sm border border-slate-200 rounded-xl shadow-sm text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-colors whitespace-nowrap"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Reset View</span>
        </button>
      </div>
    </div>
  );
};
