import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  ArrowUpDown,
  Navigation,
  Clock,
  Route as RouteIcon,
  Car,
  Footprints,
  Bike,
  AlertCircle,
} from 'lucide-react';
import type { PlaceItem } from '../types/gis';

export type TravelModeOption = 'DRIVING' | 'WALKING' | 'TWO_WHEELER';

export interface ComputedRouteSummary {
  distanceMeters: number;
  durationMillis: number;
  source: 'Google Routes API' | 'OSRM Mountain Trail Routing';
  steps: Array<{
    instruction: string;
    distanceText: string;
  }>;
}

interface RoutePlannerDrawerProps {
  open: boolean;
  onClose: () => void;
  places: PlaceItem[];
  origin: PlaceItem | null;
  destination: PlaceItem | null;
  onSelectOrigin: (place: PlaceItem | null) => void;
  onSelectDestination: (place: PlaceItem | null) => void;
  travelMode: TravelModeOption;
  onChangeTravelMode: (mode: TravelModeOption) => void;
  routeSummary: ComputedRouteSummary | null;
  routeLoading: boolean;
  routeError: string | null;
}

function formatDuration(ms: number): string {
  const totalMins = Math.round(ms / 60000);
  if (totalMins < 60) return `${totalMins} min`;
  const hrs = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  return `${hrs} hr ${mins} min`;
}

export const RoutePlannerDrawer: React.FC<RoutePlannerDrawerProps> = ({
  open,
  onClose,
  places,
  origin,
  destination,
  onSelectOrigin,
  onSelectDestination,
  travelMode,
  onChangeTravelMode,
  routeSummary,
  routeLoading,
  routeError,
}) => {
  const [originFilter, setOriginFilter] = useState('');
  const [destFilter, setDestFilter] = useState('');

  const sortedPlaces = useMemo(
    () =>
      [...places]
        .filter((p) => p.category !== 'facilities')
        .sort((a, b) => a.name.localeCompare(b.name)),
    [places]
  );

  const originOptions = useMemo(() => {
    const q = originFilter.trim().toLowerCase();
    return q
      ? sortedPlaces.filter(
          (p) =>
            p.name.toLowerCase().includes(q) || p.district.toLowerCase().includes(q)
        )
      : sortedPlaces;
  }, [sortedPlaces, originFilter]);

  const destOptions = useMemo(() => {
    const q = destFilter.trim().toLowerCase();
    return q
      ? sortedPlaces.filter(
          (p) =>
            p.name.toLowerCase().includes(q) || p.district.toLowerCase().includes(q)
        )
      : sortedPlaces;
  }, [sortedPlaces, destFilter]);

  const handleSwap = () => {
    const prevO = origin;
    const prevD = destination;
    onSelectOrigin(prevD);
    onSelectDestination(prevO);
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.aside
          initial={{ x: 400, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          exit={{ x: 400, opacity: 0 }}
          transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
          aria-label="Route Visualization Planner"
          className="w-full sm:w-[380px] h-full bg-white border-l border-slate-200 flex flex-col shrink-0 z-30 overflow-hidden shadow-lg sm:shadow-none absolute sm:relative right-0 top-0 bottom-0"
        >
          <div className="p-4 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h2 className="font-display text-sm font-bold text-slate-900">
                Route Visualization
              </h2>
              <p className="text-xs text-slate-500">
                Compute distance & path between two Uttarakhand places
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close route planner"
              className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-4 space-y-4 border-b border-slate-200">
            {/* Travel Mode Selector */}
            <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg">
              {(
                [
                  { id: 'DRIVING', label: 'Drive', icon: Car },
                  { id: 'TWO_WHEELER', label: '2-Wheeler', icon: Bike },
                  { id: 'WALKING', label: 'Trek / Walk', icon: Footprints },
                ] as const
              ).map((m) => {
                const Icon = m.icon;
                const active = travelMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onChangeTravelMode(m.id)}
                    className={`flex items-center justify-center gap-1.5 py-1.5 px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{m.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Origin Picker */}
            <div className="space-y-1.5">
              <label htmlFor="route-origin-select" className="text-xs font-medium text-slate-700">
                Origin Location
              </label>
              <input
                type="text"
                value={originFilter}
                onChange={(e) => setOriginFilter(e.target.value)}
                placeholder="Filter origin..."
                className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:border-emerald-600"
              />
              <select
                id="route-origin-select"
                value={origin?.id || ''}
                onChange={(e) => {
                  const found = sortedPlaces.find((p) => p.id === e.target.value) || null;
                  onSelectOrigin(found);
                }}
                className="w-full px-3 py-2 text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-emerald-600"
              >
                <option value="">Select starting location...</option>
                {originOptions.slice(0, 200).map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.district})
                  </option>
                ))}
              </select>
            </div>

            {/* Swap Button */}
            <div className="flex justify-center -my-1">
              <button
                type="button"
                onClick={handleSwap}
                disabled={!origin && !destination}
                className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium text-slate-600 hover:text-slate-900 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-md transition-colors disabled:opacity-40"
              >
                <ArrowUpDown className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Swap</span>
              </button>
            </div>

            {/* Destination Picker */}
            <div className="space-y-1.5">
              <label htmlFor="route-dest-select" className="text-xs font-medium text-slate-700">
                Destination Location
              </label>
              <input
                type="text"
                value={destFilter}
                onChange={(e) => setDestFilter(e.target.value)}
                placeholder="Filter destination..."
                className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:border-emerald-600"
              />
              <select
                id="route-dest-select"
                value={destination?.id || ''}
                onChange={(e) => {
                  const found = sortedPlaces.find((p) => p.id === e.target.value) || null;
                  onSelectDestination(found);
                }}
                className="w-full px-3 py-2 text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-emerald-600"
              >
                <option value="">Select destination location...</option>
                {destOptions.slice(0, 200).map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.district})
                  </option>
                ))}
              </select>
            </div>

            {(origin || destination) && (
              <button
                type="button"
                onClick={() => {
                  onSelectOrigin(null);
                  onSelectDestination(null);
                }}
                className="w-full py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors"
              >
                Clear Route
              </button>
            )}
          </div>

          {/* Route Summary & Turn-by-turn Steps */}
          <div className="flex-1 overflow-y-auto p-4">
            {routeLoading ? (
              <div className="space-y-3 py-4">
                <div className="h-16 bg-slate-100 rounded-lg animate-pulse" />
                <div className="h-10 bg-slate-100 rounded-lg animate-pulse" />
                <div className="h-10 bg-slate-100 rounded-lg animate-pulse" />
              </div>
            ) : routeError ? (
              <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{routeError}</span>
              </div>
            ) : !origin || !destination ? (
              <div className="py-10 text-center px-3">
                <Navigation className="w-6 h-6 text-slate-300 mx-auto mb-2" aria-hidden="true" />
                <p className="text-xs font-medium text-slate-700">
                  Select both Origin and Destination
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  You can also click any place marker on the map and choose &ldquo;Directions Here&rdquo; or &ldquo;Start Route Here&rdquo;.
                </p>
              </div>
            ) : routeSummary ? (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3 bg-emerald-50/70 border border-emerald-200 rounded-lg">
                    <div className="text-[11px] text-emerald-800 flex items-center gap-1">
                      <RouteIcon className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Distance</span>
                    </div>
                    <div className="font-mono text-base font-bold text-slate-900 tabular-nums mt-0.5">
                      {(routeSummary.distanceMeters / 1000).toFixed(1)} km
                    </div>
                  </div>
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                    <div className="text-[11px] text-slate-600 flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Est. Time</span>
                    </div>
                    <div className="font-mono text-base font-bold text-slate-900 tabular-nums mt-0.5">
                      {formatDuration(routeSummary.durationMillis)}
                    </div>
                  </div>
                </div>

                <div className="text-[11px] text-slate-500">
                  Computed via {routeSummary.source}
                </div>

                {routeSummary.steps.length > 0 && (
                  <div className="space-y-2">
                    <h3 className="text-xs font-semibold text-slate-900">
                      Route Itinerary ({routeSummary.steps.length} steps)
                    </h3>
                    <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden">
                      {routeSummary.steps.map((step, idx) => (
                        <div key={idx} className="p-2.5 text-xs bg-white flex items-start justify-between gap-2">
                          <div className="flex items-start gap-2 min-w-0">
                            <span className="font-mono text-[11px] text-slate-400 tabular-nums shrink-0 mt-0.5">
                              {String(idx + 1).padStart(2, '0')}.
                            </span>
                            <span className="text-slate-700 leading-snug">{step.instruction}</span>
                          </div>
                          {step.distanceText && (
                            <span className="font-mono text-[11px] text-slate-500 tabular-nums shrink-0">
                              {step.distanceText}
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : null}
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
};
