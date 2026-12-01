import React from 'react';
import {
  Search,
  Layers,
  MapPin,
  ChevronLeft,
  ChevronRight,
  Compass,
  Mountain,
  Waves,
  Landmark,
  Footprints,
  BedDouble,
  Eye,
  Castle,
  X,
} from 'lucide-react';
import type { DistrictInfo, LayerCategory, PlaceItem } from '../types/gis';
import { LAYER_META_MAP, TOURISM_LAYERS } from '../constants/layers';

interface ExploreSidebarProps {
  open: boolean;
  onToggleOpen: () => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  selectedDistrict: string;
  onDistrictChange: (district: string) => void;
  districts: DistrictInfo[];
  activeLayers: Set<LayerCategory>;
  onToggleLayer: (layer: LayerCategory) => void;
  onToggleAllLayers: (enable: boolean) => void;
  layerCounts: Record<LayerCategory, number>;
  places: PlaceItem[];
  selectedPlaceId: string | null;
  onSelectPlace: (place: PlaceItem) => void;
  loading: boolean;
}

export function getCategoryIcon(category: LayerCategory, className = 'w-4 h-4') {
  switch (category) {
    case 'attractions':
      return <Compass className={className} />;
    case 'lakes':
      return <Waves className={className} />;
    case 'temples':
      return <Landmark className={className} />;
    case 'trekking':
      return <Footprints className={className} />;
    case 'hotels':
      return <BedDouble className={className} />;
    case 'viewpoints':
      return <Eye className={className} />;
    case 'historical':
      return <Castle className={className} />;
    default:
      return <Mountain className={className} />;
  }
}

export const ExploreSidebar: React.FC<ExploreSidebarProps> = ({
  open,
  onToggleOpen,
  searchQuery,
  onSearchChange,
  selectedDistrict,
  onDistrictChange,
  districts,
  activeLayers,
  onToggleLayer,
  onToggleAllLayers,
  layerCounts,
  places,
  selectedPlaceId,
  onSelectPlace,
  loading,
}) => {
  const allActive = TOURISM_LAYERS.every((l) => activeLayers.has(l.id));

  if (!open) {
    return (
      <div className="absolute top-4 left-4 z-20">
        <button
          type="button"
          onClick={onToggleOpen}
          className="inline-flex items-center gap-2 px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl shadow-sm text-xs font-semibold text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
        >
          <Layers className="w-4 h-4 text-emerald-700" aria-hidden="true" />
          <span>Explore Layers & Districts</span>
          <ChevronRight className="w-4 h-4 text-slate-400" aria-hidden="true" />
        </button>
      </div>
    );
  }

  return (
    <aside
      aria-label="GIS Layers and District Explorer"
      className="w-full sm:w-[340px] lg:w-[360px] h-full bg-white border-r border-slate-200 flex flex-col shrink-0 z-20 overflow-hidden"
    >
      {/* Search & Collapse Header */}
      <div className="p-4 border-b border-slate-200 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="font-display text-sm font-bold text-slate-900 truncate">
              GIS Explorer
            </h2>
            <p className="text-xs text-slate-500 tabular-nums">
              {loading ? 'Querying live geospatial feeds...' : `${places.length} mapped locations`}
            </p>
          </div>
          <button
            type="button"
            onClick={onToggleOpen}
            aria-label="Collapse sidebar"
            className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
        </div>

        {/* Live Search Input */}
        <div className="relative">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search places, lakes, temples, treks..."
            aria-label="Search Uttarakhand tourism locations"
            className="w-full pl-9 pr-8 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 transition-colors"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* District Selector */}
        <div>
          <label
            htmlFor="district-select"
            className="block text-xs font-medium text-slate-700 mb-1"
          >
            District Filter
          </label>
          <select
            id="district-select"
            value={selectedDistrict}
            onChange={(e) => onDistrictChange(e.target.value)}
            className="w-full px-3 py-2 text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600"
          >
            <option value="All">All 13 Districts of Uttarakhand</option>
            {districts.map((d) => (
              <option key={d.name} value={d.name}>
                {d.name} ({d.totalPlaces} places)
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Scrollable Body: Map Layers + Location Directory */}
      <div className="flex-1 overflow-y-auto divide-y divide-slate-200">
        {/* Map Layers Section */}
        <div className="p-4">
          <div className="flex items-center justify-between mb-2.5">
            <span className="text-xs font-semibold text-slate-800">Map Layers</span>
            <button
              type="button"
              onClick={() => onToggleAllLayers(!allActive)}
              className="text-xs font-medium text-emerald-700 hover:text-emerald-800 whitespace-nowrap"
            >
              {allActive ? 'Hide all' : 'Show all'}
            </button>
          </div>

          <div className="space-y-1">
            {TOURISM_LAYERS.map((layer) => {
              const active = activeLayers.has(layer.id);
              const count = layerCounts[layer.id] ?? 0;
              return (
                <button
                  key={layer.id}
                  type="button"
                  onClick={() => onToggleLayer(layer.id)}
                  aria-pressed={active}
                  className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-left transition-colors duration-150 ${
                    active
                      ? 'bg-slate-50 text-slate-900 hover:bg-slate-100'
                      : 'text-slate-400 hover:bg-slate-50 hover:text-slate-600'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-sm shrink-0 transition-opacity"
                      style={{
                        backgroundColor: layer.color,
                        opacity: active ? 1 : 0.3,
                      }}
                    />
                    <span className="text-xs font-medium truncate">{layer.label}</span>
                  </div>
                  <span className="font-mono text-xs tabular-nums text-slate-500 shrink-0 ml-2">
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Locations List Section */}
        <div className="p-4">
          <div className="flex items-center justify-between mb-2.5">
            <span className="text-xs font-semibold text-slate-800">
              Locations {selectedDistrict !== 'All' ? `in ${selectedDistrict}` : ''}
            </span>
            <span className="font-mono text-xs tabular-nums text-slate-500">
              {places.length}
            </span>
          </div>

          {loading ? (
            <div className="space-y-2.5">
              {Array.from({ length: 6 }).map((_, i) => (
                <div
                  key={i}
                  className="p-3 rounded-lg border border-slate-100 bg-slate-50 animate-pulse space-y-2"
                >
                  <div className="h-3.5 bg-slate-200 rounded w-3/4" />
                  <div className="h-2.5 bg-slate-200 rounded w-1/2" />
                </div>
              ))}
            </div>
          ) : places.length === 0 ? (
            <div className="py-8 text-center px-3">
              <MapPin className="w-6 h-6 text-slate-300 mx-auto mb-2" aria-hidden="true" />
              <p className="text-xs font-medium text-slate-700">No matching locations</p>
              <p className="text-xs text-slate-500 mt-1">
                Try enabling more map layers or clearing the district/search filter.
              </p>
            </div>
          ) : (
            <div className="space-y-1.5">
              {places.slice(0, 120).map((place) => {
                const meta = LAYER_META_MAP[place.category];
                const isSelected = place.id === selectedPlaceId;
                return (
                  <button
                    key={place.id}
                    type="button"
                    onClick={() => onSelectPlace(place)}
                    className={`w-full text-left p-2.5 rounded-lg border transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 ${
                      isSelected
                        ? 'bg-emerald-50/70 border-emerald-300'
                        : 'bg-white border-slate-200/80 hover:border-slate-300 hover:bg-slate-50/60'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-900 leading-snug line-clamp-1">
                        {place.name}
                      </span>
                      <span
                        className="shrink-0 mt-0.5"
                        style={{ color: meta.color }}
                        aria-hidden="true"
                      >
                        {getCategoryIcon(place.category, 'w-3.5 h-3.5')}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 text-[11px] text-slate-500 mt-1 truncate">
                      <span>{meta.shortLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span>{place.district}</span>
                      {place.elevation ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{place.elevation} m</span>
                        </>
                      ) : null}
                      {place.trailLengthKm ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{place.trailLengthKm} km</span>
                        </>
                      ) : null}
                    </div>
                  </button>
                );
              })}
              {places.length > 120 && (
                <p className="text-[11px] text-slate-500 text-center py-2">
                  Showing first 120 of {places.length} locations. Use search or district filter to narrow down.
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </aside>
  );
};
